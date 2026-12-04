"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_LIMITS, GRANT_REASONS, ORDER_KIND, ORDER_KIND_LABEL, type OrderKind } from "@/features/payment/domain/payment";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

export interface GrantPlan {
  id:           number;
  name:         string;
  profileCount: number;
}

const CUSTOM = "__custom__"; // 명목 select 의 "직접 입력"

/**
 * 이용권(선호 조건 개수 포함)·매칭권(보유 수) 지급 폼. 회원 상세(1명)와 회원 목록 일괄 지급(여러 명)이 같이 쓴다.
 * 이용권은 회원이 가진 이용권과 따로 한 장이 더 생긴다(먼저 받은 이용권의 소개를 다 쓴 뒤에 쓰고, 선호 조건 개수도 그 이용권을 쓰는 동안만 적용된다). prefBase 는 1명에게 줄 때 그 회원의 선호 조건 기본 개수다.
 * 지급하면 회원은 주문 화면에서 명목과 함께 확인한다. 보내기 전에 확인 모달을 한 번 거친다.
 */
export function GrantForm({ plans, memberIds, prefBase, onDone }: { plans: GrantPlan[]; memberIds: number[]; prefBase?: number; onDone?: () => void }) {
  const router                = useRouter();
  const [kind, setKind]       = useState<OrderKind>(ORDER_KIND.PLAN);
  const [planId, setPlanId]   = useState(String(plans[0]?.id ?? ""));
  const [picks, setPicks]     = useState("0");
  const [quantity, setQty]    = useState("1");
  const [choice, setChoice]   = useState<string>(GRANT_REASONS[0]);
  const [custom, setCustom]   = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  const reason = (choice === CUSTOM ? custom : choice).trim();
  const plan   = plans.find((p) => String(p.id) === planId);
  const target = kind === ORDER_KIND.PLAN
    ? `이용권 ${plan?.name ?? ""} (소개 ${plan?.profileCount ?? 0}명${Number(picks) > 0 ? `, 선호 조건 ${picks}개 추가` : ""})`
    : `매칭권 ${quantity}장`;
  const valid  = reason !== "" && memberIds.length > 0 && (kind === ORDER_KIND.PLAN
    ? plan !== undefined && Number.isInteger(Number(picks)) && Number(picks) >= 0 && Number(picks) <= PREF_PICK_LIMIT.MAX
    : Number.isInteger(Number(quantity)) && Number(quantity) >= 1 && Number(quantity) <= GRANT_LIMITS.QUANTITY_MAX);

  async function send() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/grants", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ memberIds, kind, reason, ...(kind === ORDER_KIND.PLAN ? { planId: Number(planId), pickCount: Number(picks) } : { quantity: Number(quantity) }) }),
      });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } catch {
      setConfirm(false);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  function closeNotice() {
    const ok = notice?.ok === true;

    setNotice(null);
    if (ok) {
      setCustom("");
      onDone?.();
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "지급했어요" : "지급할 수 없어요"} message={notice?.message} onClose={closeNotice} />
      <AdminConfirm
        open={confirm}
        title={`${memberIds.length}명에게 지급할까요?`}
        message={<>{target}<br />명목: {reason}</>}
        confirmText={busy ? "지급 중…" : "지급하기"}
        busy={busy}
        onConfirm={send}
        onClose={() => setConfirm(false)}
      />

      <div className="btn-group w-100" role="group" aria-label="지급 종류">
        {([ORDER_KIND.PLAN, ORDER_KIND.MATCH] as const).map((k) => (
          <button key={k} type="button" className={`btn ${kind === k ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
            {ORDER_KIND_LABEL[k]}
          </button>
        ))}
      </div>

      {kind === ORDER_KIND.PLAN ? (
        <div className="row g-2">
          <div className="col-12 col-md-7">
            <label className="form-label mb-1" htmlFor="grant-plan">이용권</label>
            <select id="grant-plan" className="form-select" value={planId} onChange={(e) => setPlanId(e.target.value)}>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · 소개 {p.profileCount}명</option>)}
            </select>
          </div>
          <div className="col-12 col-md-5">
            <label className="form-label mb-1" htmlFor="grant-picks">선호 조건 추가 개수</label>
            <input id="grant-picks" type="number" inputMode="numeric" min={0} max={PREF_PICK_LIMIT.MAX} className="form-control" value={picks} onChange={(e) => setPicks(e.target.value)} />
          </div>
          <div className="col-12">
            <div className="form-hint">
              {prefBase !== undefined ? `이 회원의 기본 선호 조건은 ${prefBase}개예요. 추가 개수는 기본에 더해서 주고, ` : "기본 선호 조건 개수는 회원마다 승인 때 정한 값이에요. 추가 개수는 그 기본에 더해서 주고, "}
              지급한 이용권은 따로 한 장이 더 생겨요. 먼저 받은 이용권의 소개를 다 쓴 뒤에 쓰고, 선호 조건 개수도 그 이용권을 쓰는 동안만 적용돼요.
            </div>
          </div>
        </div>
      ) : (
        <div>
          <label className="form-label mb-1" htmlFor="grant-qty">매칭권 장수 (보유 수)</label>
          <input id="grant-qty" type="number" inputMode="numeric" min={1} max={GRANT_LIMITS.QUANTITY_MAX} className="form-control" value={quantity} onChange={(e) => setQty(e.target.value)} />
          <div className="form-hint mt-1">서로 매칭 희망이 되면 보유한 매칭권을 한 장씩 써서 바로 연결돼요.</div>
        </div>
      )}

      <div>
        <label className="form-label mb-1" htmlFor="grant-reason">지급 명목 (회원이 주문 화면에서 봐요)</label>
        <select id="grant-reason" className="form-select" value={choice} onChange={(e) => setChoice(e.target.value)}>
          {GRANT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          <option value={CUSTOM}>직접 입력</option>
        </select>
        {choice === CUSTOM ? (
          <input className="form-control mt-2" maxLength={GRANT_LIMITS.REASON_MAX} placeholder="지급 명목" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="지급 명목 직접 입력" />
        ) : null}
      </div>

      <button type="button" className="btn btn-primary" disabled={!valid} onClick={() => setConfirm(true)}>
        <i className="ti ti-gift me-1" aria-hidden="true" />{memberIds.length > 1 ? `${memberIds.length}명에게 ` : ""}지급하기
      </button>
    </div>
  );
}
