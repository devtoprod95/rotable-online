import "server-only";
import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { formatPrice, ORDER_KIND } from "@/domain/payment";
import {
  cancelOrderForMember,
  createMatchOrder,
  createPickOrder,
  createPlanOrder,
  findOrderForMember,
  findPlan,
  getPaymentSettings,
  getPickPurchase,
  reportOrder,
} from "@/server/repositories/payment";
import { findPrefPickBase } from "@/server/repositories/member";
import { notifyAdmin } from "@/server/telegram";

export type OrderResult =
  | { ok: true; orderId: number }
  | { ok: false; message: string; status: number };

/** 이용권 주문. 가격을 운영진이 아직 정하지 않았으면(0원) 주문을 받지 않는다. */
export async function placePlanOrder(memberId: number, planId: number): Promise<OrderResult> {
  const plan = await findPlan(planId);
  if (plan === null) {
    return { ok: false, message: "이용권을 찾을 수 없어요.", status: 404 };
  }

  if (plan.price <= 0) {
    return { ok: false, message: "이용권 가격을 준비하고 있어요. 운영진에게 문의해 주세요.", status: 409 };
  }

  return { ok: true, orderId: await createPlanOrder(memberId, plan) };
}

/** 매칭권 주문. 나를 먼저 선택한 분의 소개 행(introductionId)에 대해서만 만들 수 있다. */
export async function placeMatchOrder(memberId: number, introductionId: number): Promise<OrderResult> {
  const settings = await getPaymentSettings();
  if (settings.matchTicketPrice <= 0) {
    return { ok: false, message: "매칭권 가격을 준비하고 있어요. 운영진에게 문의해 주세요.", status: 409 };
  }

  const orderId = await createMatchOrder(memberId, introductionId, settings.matchTicketPrice);

  return orderId === "invalid"
    ? { ok: false, message: "구매할 수 없는 소개예요.", status: 404 }
    : { ok: true, orderId };
}

/**
 * 선호 조건 추가 주문. 기본 개수 + 이미 산(확인 전 포함) 개수 + 이번 개수가 최대 개수(PREF_PICK_LIMIT.MAX)를 넘으면 받지 않는다.
 * 금액 = 지금 개당 가격 × 개수(주문에는 그 금액이 남는다).
 */
export async function placePickOrder(memberId: number, count: number): Promise<OrderResult> {
  const [settings, base, purchase] = await Promise.all([getPaymentSettings(), findPrefPickBase(memberId), getPickPurchase(memberId)]);
  if (base === 0) {
    return { ok: false, message: "승인된 뒤에 선호 조건을 추가할 수 있어요.", status: 409 };
  }

  if (settings.prefPickPrice <= 0) {
    return { ok: false, message: "선호 조건 추가 가격을 준비하고 있어요. 운영진에게 문의해 주세요.", status: 409 };
  }

  const room = PREF_PICK_LIMIT.MAX - base - purchase.confirmed - purchase.open;
  if (!Number.isInteger(count) || count < 1 || count > room) {
    return { ok: false, message: room > 0 ? `추가는 1~${room}개까지 할 수 있어요.` : `선호 조건은 최대 ${PREF_PICK_LIMIT.MAX}개까지 고를 수 있어요.`, status: 409 };
  }

  return { ok: true, orderId: await createPickOrder(memberId, count, settings.prefPickPrice * count) };
}

export type ReportResult = { ok: true } | { ok: false; message: string; status: number };

/** 입금 완료를 누르면 상태를 바꾸고 운영진에게 텔레그램으로 알린다. 알림이 실패해도 입금 완료 처리는 그대로 둔다. */
export async function reportPayment(memberId: number, orderId: number): Promise<ReportResult> {
  const order = await findOrderForMember(orderId, memberId);
  if (order === null) {
    return { ok: false, message: "주문을 찾을 수 없어요.", status: 404 };
  }

  if (!(await reportOrder(orderId, memberId))) {
    return { ok: false, message: "입금 대기 중인 주문이 아니에요.", status: 409 };
  }

  const target = order.kind === ORDER_KIND.PLAN
    ? `이용권 ${order.planName ?? ""} (소개 ${order.profileCount}명)`
    : order.kind === ORDER_KIND.PICK
      ? `선호 조건 ${order.pickCount}개 추가`
      : `매칭권 (상대: ${order.counterpart ?? "-"})`;

  await notifyAdmin([
    "💰 입금 완료 알림",
    `회원: ${order.memberName} (${order.memberPhone})`,
    `상품: ${target}`,
    `금액: ${formatPrice(order.amount)}`,
    `주문 번호: #${order.id}`,
    "관리자 > 결제 관리에서 입금을 확인해 주세요.",
  ].join("\n"));

  return { ok: true };
}

/** 아직 입금하지 않은 주문을 회원이 취소한다. */
export async function cancelPayment(memberId: number, orderId: number): Promise<ReportResult> {
  return (await cancelOrderForMember(orderId, memberId))
    ? { ok: true }
    : { ok: false, message: "입금 대기 중인 주문만 취소할 수 있어요.", status: 409 };
}
