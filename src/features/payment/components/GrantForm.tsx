"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_LIMITS, GRANT_REASONS, OPEN_EVENT, ORDER_KIND, ORDER_KIND_LABEL, planCountText, type OrderKind } from "@/features/payment/domain/payment";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

export interface GrantPlan {
  id:           number;
  name:         string;
  profileCount: number;
  unlimited:    boolean; // 평생소개권(소개 횟수 제한 없음, 한 계정에 한 번)
}

const CUSTOM = "__custom__"; // 명목 select 의 "직접 입력"
const PICK   = "pick";       // 폼의 세 번째 탭: 선호 조건 개수 바꾸기(주문 종류가 아니라 member_accounts.pref_pick_limit 를 바꾼다)

type Tab = OrderKind | typeof PICK;

/**
 * 소개권·매칭권(보유 수) 지급과 선호 조건 개수 바꾸기 폼. 회원 상세(1명)와 회원 목록 일괄 지급(여러 명)이 같이 쓴다.
 * 소개권은 따로 한 장이 더 생긴다. 소개 수가 정해진 소개권은 먼저 받은 것부터 쓰고, 평생소개권은 한 계정에 한 번만 준다(서버가 건너뛴다).
 * 선호 조건은 지급(더하기)이 아니라 N개로 바꾼다. 명목은 없고 주문 내역에도 남지 않는다. picks 는 1명일 때 지금 가진 개수다.
 * 보내기 전에 확인 모달을 한 번 거친다.
 */
export function GrantForm({ plans, memberIds, picks, onDone }: { plans: GrantPlan[]; memberIds: number[]; picks?: number; onDone?: () => void }) {
  const router                = useRouter();
  // 입력 칸 값. choice 는 명목 선택(CUSTOM 이면 custom 에 직접 입력), 숫자 칸은 문자열로 두고 보낼 때 바꾼다.
  const [input, setInput]     = useState({
    kind:     ORDER_KIND.PLAN as Tab,
    planId:   String(plans[0]?.id ?? ""),
    quantity: "1",
    limit:    String(picks ?? PREF_PICK_LIMIT.DEFAULT),
    choice:   GRANT_REASONS[0] as string,
    custom:   "",
  });
  const { kind, planId, quantity, limit, choice, custom } = input;
  const set = <K extends keyof typeof input>(key: K, value: (typeof input)[K]) => setInput((v) => ({ ...v, [key]: value }));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  const isPick = kind === PICK;
  const reason = (choice === CUSTOM ? custom : choice).trim();
  const plan   = plans.find((p) => String(p.id) === planId);
  const target = kind === ORDER_KIND.PLAN
    ? `소개권 ${plan?.name ?? ""} (${plan ? planCountText(plan) : ""})`
    : kind === ORDER_KIND.MATCH ? `매칭권 ${quantity}장` : `선호 조건 ${limit}개로 바꾸기`;
  const valid  = memberIds.length > 0 && (isPick
    ? Number.isInteger(Number(limit)) && Number(limit) >= PREF_PICK_LIMIT.MIN && Number(limit) <= PREF_PICK_LIMIT.MAX && Number(limit) !== picks
    : reason !== "" && (kind === ORDER_KIND.PLAN
      ? plan !== undefined
      : Number.isInteger(Number(quantity)) && Number(quantity) >= 1 && Number(quantity) <= GRANT_LIMITS.QUANTITY_MAX));

  async function send() {
    setBusy(true);

    try {
      const res = isPick
        ? await adminRequest("/api/admin/members/pref-pick-limit", { method: "POST", json: { memberIds, limit: Number(limit) } })
        : await adminRequest("/api/admin/grants", {
          method:  "POST",
          json:    { memberIds, kind, reason, ...(kind === ORDER_KIND.PLAN ? { planId: Number(planId) } : { quantity: Number(quantity) }) },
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
      onDone?.();
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: ORDER_KIND.PLAN,  label: ORDER_KIND_LABEL[ORDER_KIND.PLAN] },
    { key: ORDER_KIND.MATCH, label: ORDER_KIND_LABEL[ORDER_KIND.MATCH] },
    { key: PICK,             label: "선호 조건" },
  ];
  const done   = isPick ? "바꿨어요" : "지급했어요";
  const failed = isPick ? "바꿀 수 없어요" : "지급할 수 없어요";
  const action = isPick ? "바꾸기" : "지급하기";

  return (
    <div className="d-flex flex-column gap-3">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? done : failed} message={notice?.message} onClose={closeNotice} />
      <AdminConfirm
        open={confirm}
        title={isPick ? `${memberIds.length}명의 선호 조건을 ${limit}개로 바꿀까요?` : `${memberIds.length}명에게 지급할까요?`}
        message={isPick ? "더하는 것이 아니라 이 개수로 바꿔요. 이미 고른 조건이 더 많은 회원은 고른 조건이 지워지고, 다시 골라 저장해야 소개돼요." : <>{target}<br />명목: {reason}</>}
        confirmText={busy ? "처리 중…" : action}
        busy={busy}
        onConfirm={send}
        onClose={() => setConfirm(false)}
      />

      <div className="btn-group w-100" role="group" aria-label="지급 종류">
        {tabs.map((t) => (
          <button key={t.key} type="button" className={`btn ${kind === t.key ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={kind === t.key} onClick={() => set("kind", t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {kind === ORDER_KIND.PLAN ? (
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
      ) : kind === ORDER_KIND.MATCH ? (
        <div>
          <label className="form-label mb-1" htmlFor="grant-qty">매칭권 장수 (보유 수)</label>
          <input id="grant-qty" type="number" inputMode="numeric" min={1} max={GRANT_LIMITS.QUANTITY_MAX} className="form-control" value={quantity} onChange={(e) => set("quantity", e.target.value)} />
          <div className="form-hint mt-1">서로 매칭 희망이 되면 보유한 매칭권을 한 장씩 써서 바로 연결돼요.</div>
        </div>
      ) : (
        <div>
          <label className="form-label mb-1" htmlFor="grant-limit">가질 선호 조건 개수 {picks !== undefined ? <span className="text-secondary fw-normal">(지금 {picks}개)</span> : null}</label>
          <input id="grant-limit" type="number" inputMode="numeric" min={PREF_PICK_LIMIT.MIN} max={PREF_PICK_LIMIT.MAX} className="form-control" value={limit} onChange={(e) => set("limit", e.target.value)} />
          <div className="form-hint mt-1">
            더하는 것이 아니라 이 개수({PREF_PICK_LIMIT.MIN}~{PREF_PICK_LIMIT.MAX}개)로 바꿔요. 기본은 {PREF_PICK_LIMIT.DEFAULT}개이고, 소개권과 관계없이 계속 써요.
            따로 결제받은 만큼 늘려 주세요. 이미 고른 조건보다 줄이면 고른 조건이 지워져요.
          </div>
        </div>
      )}

      {isPick ? null : (
        <div>
          <label className="form-label mb-1" htmlFor="grant-reason">지급 명목 (회원이 주문 화면에서 봐요)</label>
          <select id="grant-reason" className="form-select" value={choice} onChange={(e) => set("choice", e.target.value)}>
            {GRANT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            <option value={CUSTOM}>직접 입력</option>
          </select>
          {choice === CUSTOM ? (
            <input className="form-control mt-2" maxLength={GRANT_LIMITS.REASON_MAX} placeholder="지급 명목" value={custom} onChange={(e) => set("custom", e.target.value)} aria-label="지급 명목 직접 입력" />
          ) : null}
        </div>
      )}

      <button type="button" className="btn btn-primary" disabled={!valid} onClick={() => setConfirm(true)}>
        <i className={`ti ti-${isPick ? "adjustments-alt" : "gift"} me-1`} aria-hidden="true" />{memberIds.length > 1 ? `${memberIds.length}명 ` : ""}{action}
      </button>
    </div>
  );
}
