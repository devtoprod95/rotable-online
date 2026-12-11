import "server-only";
import { PURCHASE_LIMITS, isPayMethod } from "@/features/payment/domain/payment";
import type { PurchasePay } from "@/features/payment/server/repository";

/**
 * 요청 본문의 받은 금액(amount, 1명당 원)과 결제수단(method)을 검사한다. 잘못됐으면 null.
 * 금액 0 은 무료 지급이다(결제수단은 어디서 받았는지를 그대로 고른다).
 */
export function parseGrantPay(value: { amount?: unknown; method?: unknown }): PurchasePay | null {
  const amount = Number(value.amount ?? 0);

  if (!isPayMethod(value.method) || !Number.isInteger(amount) || amount < 0 || amount > PURCHASE_LIMITS.AMOUNT_MAX) {
    return null;
  }

  return { amount, method: value.method };
}
