"use client";

import type { GrantPlan } from "@/features/payment/components/GrantForm";
import { PURCHASE_LIMITS, PURCHASE_REASONS, DEFAULT_PAY_METHOD, planCountText, type PayMethod } from "@/features/payment/domain/payment";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PayAmountInput, PayMethodField } from "@/features/payment/components/PayFields";

const CUSTOM = "__custom__"; // 명목 select 의 "직접 입력"

/** 승인할 때 함께 지급할 내용. planId "" = 소개권 지급 안 함, matchQty·pickQty "0" = 매칭권·선호 조건 지급 안 함. 금액은 상품마다 따로(기본 0원 = 무료). */
export interface ApproveGrant {
  planId:      string;
  planAmount:  string;
  matchQty:    string;
  matchAmount: string;
  pickQty:     string;
  pickAmount:  string;
  choice:      string;
  custom:      string;
  method:      PayMethod;
}

export const EMPTY_APPROVE_GRANT: ApproveGrant = {
  planId:      "",
  planAmount:  "0",
  matchQty:    "0",
  matchAmount: "0",
  pickQty:     "0",
  pickAmount:  "0",
  choice:      PURCHASE_REASONS[0],
  custom:      "",
  method:      DEFAULT_PAY_METHOD,
};

const PICK_ROOM = PREF_PICK_LIMIT.MAX - PREF_PICK_LIMIT.DEFAULT; // 한 번에 더할 수 있는 선호 조건 개수

/** 서버로 보낼 지급 내용. 아무것도 지급하지 않으면 null. 금액은 상품마다 따로 보낸다(서버가 상품별 지급 행에 그대로 저장). */
export function approveGrantPayload(g: ApproveGrant): { planId?: number; planAmount?: number; matchQuantity?: number; matchAmount?: number; pickQuantity?: number; pickAmount?: number; reason: string; method: PayMethod } | null {
  const planId = g.planId === "" ? null : Number(g.planId);
  const match  = Number(g.matchQty);
  const pick   = Number(g.pickQty);

  if (planId === null && !(match > 0) && !(pick > 0)) {
    return null;
  }

  return {
    ...(planId === null ? {} : { planId, planAmount: Number(g.planAmount || 0) }),
    ...(match > 0 ? { matchQuantity: match, matchAmount: Number(g.matchAmount || 0) } : {}),
    ...(pick > 0 ? { pickQuantity: pick, pickAmount: Number(g.pickAmount || 0) } : {}),
    reason: (g.choice === CUSTOM ? g.custom : g.choice).trim(),
    method: g.method,
  };
}

const validAmount = (value: string): boolean => Number.isInteger(Number(value || 0)) && Number(value || 0) >= 0 && Number(value || 0) <= PURCHASE_LIMITS.AMOUNT_MAX;
const validQty    = (value: string, max: number): boolean => value === "0" || (Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= max);

/** 입력이 올바른가(지급하지 않으면 올바르다). */
export function approveGrantValid(g: ApproveGrant): boolean {
  const payload = approveGrantPayload(g);
  if (payload === null) {
    return true;
  }

  return payload.reason !== ""
    && validQty(g.matchQty, PURCHASE_LIMITS.QUANTITY_MAX) && validQty(g.pickQty, PICK_ROOM)
    && validAmount(g.planAmount) && validAmount(g.matchAmount) && validAmount(g.pickAmount);
}

/**
 * 승인 화면(한 명·일괄)에 끼우는 "승인과 함께 지급" 입력. 소개권·매칭권·선호 조건 추가를 각각 고르고 상품마다 받은 금액(회원 1명당, 기본 0원)을 넣는다.
 * 결제수단·명목은 한 번만 고른다. 아무것도 고르지 않으면 지급하지 않는다. 모바일(375px): 상품마다 선택(개수)과 금액이 전체 폭으로 위아래로 쌓인다.
 */
export function ApproveGrantFields({ plans, value, onChange }: { plans: GrantPlan[]; value: ApproveGrant; onChange: (value: ApproveGrant) => void }) {
  const set  = (patch: Partial<ApproveGrant>) => onChange({ ...value, ...patch });
  const some = value.planId !== "" || Number(value.matchQty) > 0 || Number(value.pickQty) > 0;

  return (
    <div className="border rounded p-3 d-flex flex-column gap-3">
      <div className="fw-bold">승인과 함께 지급 (선택)</div>

      <div className="row g-2">
        <div className="col-12 col-md-8">
          <label className="form-label mb-1" htmlFor="ag-plan">소개권</label>
          <select id="ag-plan" className="form-select" value={value.planId} onChange={(e) => set({ planId: e.target.value })}>
            <option value="">지급 안 함</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {planCountText(p)}</option>)}
          </select>
        </div>
        {value.planId !== "" ? (
          <div className="col-12 col-md-4"><PayAmountInput id="ag-plan-amount" label="소개권 받은 금액" value={value.planAmount} onChange={(planAmount) => set({ planAmount })} /></div>
        ) : null}
      </div>

      <div className="row g-2">
        <div className="col-12 col-md-8">
          <label className="form-label mb-1" htmlFor="ag-match">추가할 매칭권 (+장)</label>
          <input id="ag-match" type="number" inputMode="numeric" min={0} max={PURCHASE_LIMITS.QUANTITY_MAX} className="form-control" value={value.matchQty} onChange={(e) => set({ matchQty: e.target.value })} />
        </div>
        {Number(value.matchQty) > 0 ? (
          <div className="col-12 col-md-4"><PayAmountInput id="ag-match-amount" label="매칭권 받은 금액" value={value.matchAmount} onChange={(matchAmount) => set({ matchAmount })} /></div>
        ) : null}
      </div>

      <div className="row g-2">
        <div className="col-12 col-md-8">
          <label className="form-label mb-1" htmlFor="ag-pick">추가할 선호 조건 (+개, 기본 {PREF_PICK_LIMIT.DEFAULT}개에 더해요)</label>
          <input id="ag-pick" type="number" inputMode="numeric" min={0} max={PICK_ROOM} className="form-control" value={value.pickQty} onChange={(e) => set({ pickQty: e.target.value })} />
        </div>
        {Number(value.pickQty) > 0 ? (
          <div className="col-12 col-md-4"><PayAmountInput id="ag-pick-amount" label="선호 조건 받은 금액" value={value.pickAmount} onChange={(pickAmount) => set({ pickAmount })} /></div>
        ) : null}
      </div>

      {some ? (
        <>
          <PayMethodField value={value.method} onChange={(method) => set({ method })} />
          <div>
            <label className="form-label mb-1" htmlFor="ag-reason">지급 명목</label>
            <select id="ag-reason" className="form-select" value={value.choice} onChange={(e) => set({ choice: e.target.value })}>
              {PURCHASE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
              <option value={CUSTOM}>직접 입력</option>
            </select>
            {value.choice === CUSTOM ? (
              <input className="form-control mt-2" maxLength={PURCHASE_LIMITS.REASON_MAX} placeholder="지급 명목" value={value.custom} onChange={(e) => set({ custom: e.target.value })} aria-label="지급 명목 직접 입력" />
            ) : null}
            <div className="form-hint mt-1">금액은 실제로 받은 금액이에요. 돈을 받지 않았으면 0원으로 두세요(매출 화면에 무료로 남아요).</div>
          </div>
        </>
      ) : null}
    </div>
  );
}
