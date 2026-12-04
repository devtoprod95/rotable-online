"use client";

import type { GrantPlan } from "@/features/payment/components/GrantForm";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_LIMITS, GRANT_REASONS } from "@/features/payment/domain/payment";

const CUSTOM = "__custom__"; // 명목 select 의 "직접 입력"

/** 승인할 때 함께 지급할 내용. planId "" = 이용권 지급 안 함, matchQty "0" = 매칭권 지급 안 함. */
export interface ApproveGrant {
  planId:   string;
  picks:    string;
  matchQty: string;
  choice:   string;
  custom:   string;
}

export const EMPTY_APPROVE_GRANT: ApproveGrant = { planId: "", picks: "0", matchQty: "0", choice: GRANT_REASONS[0], custom: "" };

/** 서버로 보낼 지급 내용. 아무것도 지급하지 않으면 null. */
export function approveGrantPayload(g: ApproveGrant): { planId?: number; pickCount?: number; matchQuantity?: number; reason: string } | null {
  const planId   = g.planId === "" ? null : Number(g.planId);
  const quantity = Number(g.matchQty);

  if (planId === null && !(quantity > 0)) {
    return null;
  }

  return {
    ...(planId === null ? {} : { planId, pickCount: Number(g.picks) }),
    ...(quantity > 0 ? { matchQuantity: quantity } : {}),
    reason: (g.choice === CUSTOM ? g.custom : g.choice).trim(),
  };
}

/** 입력이 올바른가(지급하지 않으면 올바르다). */
export function approveGrantValid(g: ApproveGrant): boolean {
  const payload = approveGrantPayload(g);
  if (payload === null) {
    return true;
  }

  return payload.reason !== ""
    && (payload.planId === undefined || (Number.isInteger(payload.pickCount) && payload.pickCount! >= 0 && payload.pickCount! <= PREF_PICK_LIMIT.MAX))
    && (g.matchQty === "0" || (Number.isInteger(Number(g.matchQty)) && Number(g.matchQty) >= 1 && Number(g.matchQty) <= GRANT_LIMITS.QUANTITY_MAX));
}

/** 승인 화면(한 명·일괄)에 끼우는 "승인과 함께 지급" 입력. 이용권(선호 조건 추가 개수 포함)과 매칭권 장수를 고른다. 아무것도 고르지 않으면 지급하지 않는다. */
export function ApproveGrantFields({ plans, value, onChange }: { plans: GrantPlan[]; value: ApproveGrant; onChange: (value: ApproveGrant) => void }) {
  const set = (patch: Partial<ApproveGrant>) => onChange({ ...value, ...patch });

  return (
    <div className="border rounded p-3 d-flex flex-column gap-3">
      <div className="fw-bold">승인과 함께 지급 (선택)</div>
      <div className="row g-2">
        <div className="col-12 col-md-7">
          <label className="form-label mb-1" htmlFor="ag-plan">이용권</label>
          <select id="ag-plan" className="form-select" value={value.planId} onChange={(e) => set({ planId: e.target.value })}>
            <option value="">지급 안 함</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · 소개 {p.profileCount}명</option>)}
          </select>
        </div>
        <div className="col-6 col-md-5">
          <label className="form-label mb-1" htmlFor="ag-picks">선호 조건 추가</label>
          <input id="ag-picks" type="number" inputMode="numeric" min={0} max={PREF_PICK_LIMIT.MAX} className="form-control" value={value.picks} disabled={value.planId === ""} onChange={(e) => set({ picks: e.target.value })} />
        </div>
        <div className="col-6 col-md-4">
          <label className="form-label mb-1" htmlFor="ag-match">매칭권 (장)</label>
          <input id="ag-match" type="number" inputMode="numeric" min={0} max={GRANT_LIMITS.QUANTITY_MAX} className="form-control" value={value.matchQty} onChange={(e) => set({ matchQty: e.target.value })} />
        </div>
      </div>
      {value.planId !== "" || Number(value.matchQty) > 0 ? (
        <div>
          <label className="form-label mb-1" htmlFor="ag-reason">지급 명목</label>
          <select id="ag-reason" className="form-select" value={value.choice} onChange={(e) => set({ choice: e.target.value })}>
            {GRANT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            <option value={CUSTOM}>직접 입력</option>
          </select>
          {value.choice === CUSTOM ? (
            <input className="form-control mt-2" maxLength={GRANT_LIMITS.REASON_MAX} placeholder="지급 명목" value={value.custom} onChange={(e) => set({ custom: e.target.value })} aria-label="지급 명목 직접 입력" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
