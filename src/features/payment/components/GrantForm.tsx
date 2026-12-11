"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PURCHASE_KIND, PURCHASE_KIND_LABEL, PURCHASE_LIMITS, PURCHASE_REASONS, OPEN_EVENT, planCountText, type PurchaseKind } from "@/features/payment/domain/payment";
import { EMPTY_PAY, PayFields, payPayload, payText, payValid, type PayInput } from "@/features/payment/components/PayFields";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

export interface GrantPlan {
  id:           number;
  name:         string;
  profileCount: number;
  unlimited:    boolean; // 평생소개권(소개 횟수 제한 없음, 한 계정에 한 번)
}

const CUSTOM = "__custom__"; // 명목 select 의 "직접 입력"

/**
 * 소개권·매칭권(보유 수)·선호 조건 추가 지급 폼. 회원 상세(1명)와 회원 목록 일괄 지급(여러 명)이 같이 쓴다.
 * 어떤 지급이든 받은 금액(회원 1명당)과 결제수단을 함께 남긴다(매출의 원본). 무료 지급은 금액을 0원으로 두고, 결제수단은 어디서 받은 회원인지(프립·문토·계좌이체)로 고른다.
 * 소개권은 따로 한 장이 더 생긴다. 소개 수가 정해진 소개권은 먼저 받은 것부터 쓰고, 평생소개권은 한 계정에 한 번만 준다(서버가 건너뛴다).
 * 매칭권·선호 조건은 지금 가진 수에 더하는 지급이다(덮어쓰지 않는다. 지급 한 건이 기록 한 줄이 되고 보유 수는 합계로 계산한다). 선호 조건은 최대 PREF_PICK_LIMIT.MAX 까지.
 * picks·matchHeld 는 1명일 때 지금 가진 선호 조건 개수·보유 매칭권 장수로, 지급 뒤 합계를 미리 보여 준다.
 * 보내기 전에 확인 모달을 한 번 거친다.
 */
export function GrantForm({ plans, memberIds, picks, matchHeld, onDone }: { plans: GrantPlan[]; memberIds: number[]; picks?: number; matchHeld?: number; onDone?: () => void }) {
  const router                = useRouter();
  // 입력 칸 값. choice 는 명목 선택(CUSTOM 이면 custom 에 직접 입력), 숫자 칸은 문자열로 두고 보낼 때 바꾼다.
  const [input, setInput]     = useState({
    kind:     PURCHASE_KIND.PLAN as PurchaseKind,
    planId:   String(plans[0]?.id ?? ""),
    quantity: "1",
    choice:   PURCHASE_REASONS[0] as string,
    custom:   "",
  });
  const [pay, setPay]         = useState<PayInput>(EMPTY_PAY);
  const { kind, planId, quantity, choice, custom } = input;
  const set = <K extends keyof typeof input>(key: K, value: (typeof input)[K]) => setInput((v) => ({ ...v, [key]: value }));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  const isPick = kind === PURCHASE_KIND.PICK;
  const reason = (choice === CUSTOM ? custom : choice).trim();
  const plan   = plans.find((p) => String(p.id) === planId);
  const room   = picks === undefined ? PREF_PICK_LIMIT.MAX - PREF_PICK_LIMIT.DEFAULT : PREF_PICK_LIMIT.MAX - picks; // 더 추가할 수 있는 개수(1명일 때는 지금 개수 기준)
  const target = kind === PURCHASE_KIND.PLAN
    ? `소개권 ${plan?.name ?? ""} (${plan ? planCountText(plan) : ""})`
    : kind === PURCHASE_KIND.MATCH ? `매칭권 +${quantity}장` : `선호 조건 +${quantity}개`;
  const valid  = memberIds.length > 0 && reason !== "" && payValid(pay) && (kind === PURCHASE_KIND.PLAN
    ? plan !== undefined
    : Number.isInteger(Number(quantity)) && Number(quantity) >= 1 && Number(quantity) <= (isPick ? Math.max(1, room) : PURCHASE_LIMITS.QUANTITY_MAX) && !(isPick && room < 1));

  async function send() {
    setBusy(true);

    try {
      const res = await adminRequest("/api/admin/grants", {
        method: "POST",
        json:   { memberIds, kind, reason, ...payPayload(pay), ...(kind === PURCHASE_KIND.PLAN ? { planId: Number(planId) } : { quantity: Number(quantity) }) },
      });

      setConfirm(false);
      setNotice({ message: res.message, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  function closeNotice() {
    const ok = notice?.ok === true;

    setNotice(null);
    if (ok) {
      set("custom", "");
      setPay(EMPTY_PAY);
      onDone?.();
    }
  }

  const tabs = [PURCHASE_KIND.PLAN, PURCHASE_KIND.MATCH, PURCHASE_KIND.PICK] as const;

  return (
    <div className="d-flex flex-column gap-3">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "지급했어요" : "지급할 수 없어요"} message={notice?.message} onClose={closeNotice} />
      <AdminConfirm
        open={confirm}
        title={`${memberIds.length}명에게 지급할까요?`}
        message={<>{target}<br />받은 금액(1명당): {payText(pay)}{memberIds.length > 1 && payPayload(pay).amount > 0 ? ` · 합계 ${(payPayload(pay).amount * memberIds.length).toLocaleString("ko-KR")}원` : ""}<br />명목: {reason}</>}
        confirmText={busy ? "처리 중…" : "지급하기"}
        busy={busy}
        onConfirm={send}
        onClose={() => setConfirm(false)}
      />

      <div className="btn-group w-100" role="group" aria-label="지급 종류">
        {tabs.map((t) => (
          <button key={t} type="button" className={`btn ${kind === t ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={kind === t} onClick={() => set("kind", t)}>
            {PURCHASE_KIND_LABEL[t]}
          </button>
        ))}
      </div>

      {kind === PURCHASE_KIND.PLAN ? (
        <div>
          <label className="form-label mb-1" htmlFor="grant-plan">소개권</label>
          <select id="grant-plan" className="form-select" value={planId} onChange={(e) => set("planId", e.target.value)}>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {planCountText(p)}</option>)}
          </select>
          <div className="form-hint mt-1">
            {plan?.unlimited
              ? `소개 횟수 제한 없이 소개할 수 있어요. 한 계정에 한 번만 지급되고, 이미 받은 회원은 건너뛰어요. 오픈 이벤트로 주면 명목을 "${OPEN_EVENT.reason}"으로 골라 주세요.`
              : "지급한 소개권은 따로 한 장이 더 생겨요. 먼저 받은 소개권의 소개를 다 쓴 뒤에 쓰고, 평생소개권이 있으면 이 소개권을 먼저 써요."}
          </div>
        </div>
      ) : kind === PURCHASE_KIND.MATCH ? (
        <div>
          <label className="form-label mb-1" htmlFor="grant-qty">추가할 매칭권 (+장)</label>
          <input id="grant-qty" type="number" inputMode="numeric" min={1} max={PURCHASE_LIMITS.QUANTITY_MAX} className="form-control" value={quantity} onChange={(e) => set("quantity", e.target.value)} />
          <div className="form-hint mt-1">
            {matchHeld !== undefined && Number(quantity) >= 1 ? <b>지금 {matchHeld}장 + {Number(quantity)}장 = {matchHeld + Number(quantity)}장. </b> : null}
            지금 보유한 매칭권에 더해져요. 서로 매칭 희망이 되면 한 장씩 써서 바로 연결돼요.
          </div>
        </div>
      ) : (
        <div>
          <label className="form-label mb-1" htmlFor="grant-pick">추가할 선호 조건 (+개)</label>
          <input id="grant-pick" type="number" inputMode="numeric" min={1} max={Math.max(1, room)} className="form-control" value={quantity} onChange={(e) => set("quantity", e.target.value)} />
          <div className="form-hint mt-1">
            {picks !== undefined && Number(quantity) >= 1 ? <b>지금 {picks}개 + {Number(quantity)}개 = {picks + Number(quantity)}개. </b> : null}
            가진 개수에 더해요(기본 {PREF_PICK_LIMIT.DEFAULT}개, 최대 {PREF_PICK_LIMIT.MAX}개). 소개권과 관계없이 계속 써요.
            {room < 1 ? " 이미 최대 개수를 가졌어요." : " 지급한 뒤 회원이 늘어난 개수만큼 다시 골라 저장하면 돼요."}
          </div>
        </div>
      )}

      <PayFields value={pay} onChange={setPay} idPrefix="grant" />

      <div>
        <label className="form-label mb-1" htmlFor="grant-reason">지급 명목 (회원이 주문 화면에서 봐요)</label>
        <select id="grant-reason" className="form-select" value={choice} onChange={(e) => set("choice", e.target.value)}>
          {PURCHASE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          <option value={CUSTOM}>직접 입력</option>
        </select>
        {choice === CUSTOM ? (
          <input className="form-control mt-2" maxLength={PURCHASE_LIMITS.REASON_MAX} placeholder="지급 명목" value={custom} onChange={(e) => set("custom", e.target.value)} aria-label="지급 명목 직접 입력" />
        ) : null}
      </div>

      <button type="button" className="btn btn-primary" disabled={!valid} onClick={() => setConfirm(true)}>
        <i className="ti ti-gift me-1" aria-hidden="true" />{memberIds.length > 1 ? `${memberIds.length}명 ` : ""}지급하기
      </button>
    </div>
  );
}
