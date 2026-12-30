"use client";

import { PURCHASE_LIMITS, DEFAULT_PAY_METHOD, PAY_METHODS, PAY_METHOD_LABEL, type PayMethod } from "@/features/payment/domain/payment";

/** 지급 폼의 받은 금액·결제수단 입력 값. 금액은 입력 칸이라 문자열로 두고, 보낼 때 숫자로 바꾼다. */
export interface PayInput {
  amount: string;
  method: PayMethod;
}

export const EMPTY_PAY: PayInput = { amount: "0", method: DEFAULT_PAY_METHOD }; // 기본 0원(무료)

/** 서버로 보낼 값. 금액이 비어 있으면 0원(무료)으로 본다. */
export const payPayload = (pay: PayInput): { amount: number; method: PayMethod } => ({ amount: Number(pay.amount || 0), method: pay.method });

/** 입력이 올바른가. */
export function payValid(pay: PayInput): boolean {
  const { amount } = payPayload(pay);

  return Number.isInteger(amount) && amount >= 0 && amount <= PURCHASE_LIMITS.AMOUNT_MAX;
}

/** 확인 모달에 쓰는 한 줄 요약. 예) "29,000원 · 계좌이체", 금액이 0이면 "무료 · 프립" */
export const payText = (pay: PayInput): string => {
  const { amount, method } = payPayload(pay);

  return `${amount > 0 ? `${amount.toLocaleString("ko-KR")}원` : "무료"} · ${PAY_METHOD_LABEL[method]}`;
};

/** 결제수단 선택(어디서 받았는가). 버튼 3개가 한 줄에 균등하게(각 40px 이상). */
export function PayMethodField({ value, onChange }: { value: PayMethod; onChange: (method: PayMethod) => void }) {
  return (
    <div>
      <div className="form-label mb-1">결제수단</div>
      <div className="btn-group w-100" role="group" aria-label="결제수단">
        {PAY_METHODS.map((m) => (
          <button key={m} type="button" className={`btn ${value === m ? "btn-primary" : "btn-outline-primary"}`} aria-pressed={value === m} onClick={() => onChange(m)}>
            {PAY_METHOD_LABEL[m]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** 받은 금액 입력 한 칸(원). 승인 화면처럼 상품마다 금액을 따로 받을 때도 이 칸을 쓴다. */
export function PayAmountInput({ value, onChange, id, label = "받은 금액 (회원 1명당)" }: { value: string; onChange: (amount: string) => void; id: string; label?: string }) {
  return (
    <div>
      <label className="form-label mb-1" htmlFor={id}>{label}</label>
      <div className="input-group">
        <input id={id} type="number" inputMode="numeric" min={0} max={PURCHASE_LIMITS.AMOUNT_MAX} step={100} className="form-control" value={value} placeholder="0" onChange={(e) => onChange(e.target.value)} />
        <span className="input-group-text">원</span>
      </div>
    </div>
  );
}

/**
 * 받은 금액과 결제수단 입력. 매출의 원본이라 지급할 때마다 정확히 넣는다(회원 한 명당 받은 금액). 기본은 0원(무료)이다.
 * 결제수단은 어디서 받았는가(프립·문토·계좌이체)이고, 무료는 금액 0원으로 남긴다(예: 문토에서 무료). 모바일(375px): 결제수단 버튼 3개가 한 줄에, 금액은 그 아래 전체 폭.
 */
export function PayFields({ value, onChange, idPrefix = "pay" }: { value: PayInput; onChange: (value: PayInput) => void; idPrefix?: string }) {
  return (
    <div className="d-flex flex-column gap-2">
      <PayMethodField value={value.method} onChange={(method) => onChange({ ...value, method })} />
      <div>
        <PayAmountInput value={value.amount} onChange={(amount) => onChange({ ...value, amount })} id={`${idPrefix}-amount`} />
        <div className="form-hint mt-1">실제로 받은 금액을 넣어 주세요. 매출 화면에 이 금액이 합산돼요. 돈을 받지 않은 무료 지급(이벤트 보상 등)은 0원으로 두세요.</div>
      </div>
    </div>
  );
}
