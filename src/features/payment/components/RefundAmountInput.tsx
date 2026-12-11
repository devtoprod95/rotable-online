"use client";

/**
 * 환불 창의 "돌려준 금액" 입력. 매칭권 환불·소개권 반환이 같이 쓴다. 이 값이 payment_refunds.amount 로 남아 매출의 환불 합계가 된다.
 * max = 이 결제에서 더 돌려줄 수 있는 금액(받은 금액 - 이미 돌려준 금액, 서버 findRefundable). 돌려준 돈이 없으면 0.
 * 모바일: 전체 폭, 높이 40px 이상.
 */
export function RefundAmountInput({ value, max, onChange }: { value: string; max: number; onChange: (value: string) => void }) {
  return (
    <label className="d-block mb-2">
      <span className="d-block small fw-bold mb-1">돌려준 금액(원)</span>
      <input
        type="number"
        inputMode="numeric"
        className="form-control"
        style={{ minHeight: 40 }}
        min={0}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="d-block text-secondary small mt-1">최대 {max.toLocaleString("ko-KR")}원. 돌려준 돈이 없으면 0원이에요. 이 금액이 매출에서 환불로 빠져요.</span>
    </label>
  );
}

/** 입력값을 정수 원으로 바꾼다. 비었거나 숫자가 아니면 null. */
export const parseRefundAmount = (value: string): number | null => (/^\d+$/.test(value.trim()) ? Number(value.trim()) : null);
