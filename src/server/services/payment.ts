import "server-only";
import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { formatPrice, ORDER_KIND, planPurchaseBlock } from "@/domain/payment";
import {
  cancelOrderForMember,
  cancelWaitingPlanOrders,
  createMatchOrder,
  createPlanOrder,
  findOrderForMember,
  findOpenPlanOrder,
  findPlan,
  getPaymentSettings,
  getQuota,
  reportOrder,
} from "@/server/repositories/payment";
import { findPrefPickBase } from "@/server/repositories/member";
import { notifyAdmin } from "@/server/telegram";

export type OrderResult =
  | { ok: true; orderId: number; replaced?: number } // replaced: 새 주문으로 대체되어 취소된 예전 결제 대기 주문 수
  | { ok: false; message: string; status: number };

/**
 * 이용권 주문(선호 조건 추가 개수를 함께 산다). 기본 개수(승인 때 정한 값)는 이용권에 포함되고,
 * extraPicks 개를 더하면 기본 + extraPicks 개까지 고를 수 있다(최대 PREF_PICK_LIMIT.MAX).
 * 금액 = 이용권 가격 + 개당 가격 × extraPicks. 이용권이나 개당 가격이 0원(아직 정하지 않음)이면 받지 않는다.
 * 아직 입금 완료를 누르지 않은 예전 이용권 주문은 새 주문으로 대체한다(취소하고 그 수를 replaced 로 알린다).
 * 지금 이용권의 남은 소개 수를 다 쓴 뒤에만 살 수 있다(남은 수가 있는데 또 사면 소개할 때 어느 이용권인지 복잡해진다).
 * 결제 확인 중인 이용권 주문이 있어도 받지 않는다(확인이 끝나면 그 이용권이 지금 이용권이 된다).
 */
export async function placePlanOrder(memberId: number, planId: number, extraPicks: number): Promise<OrderResult> {
  const [plan, settings, base, quota, openPlan] = await Promise.all([
    findPlan(planId),
    getPaymentSettings(),
    findPrefPickBase(memberId),
    getQuota(memberId),
    findOpenPlanOrder(memberId),
  ]);
  const blocked = planPurchaseBlock(quota.remaining, openPlan?.status ?? null);
  if (blocked !== null) {
    return { ok: false, message: blocked, status: 409 };
  }

  if (plan === null) {
    return { ok: false, message: "이용권을 찾을 수 없어요.", status: 404 };
  }

  if (plan.price <= 0) {
    return { ok: false, message: "이용권 가격을 준비하고 있어요. 운영진에게 문의해 주세요.", status: 409 };
  }

  const room = Math.max(0, PREF_PICK_LIMIT.MAX - base);
  if (!Number.isInteger(extraPicks) || extraPicks < 0 || extraPicks > room) {
    return { ok: false, message: `선호 조건 추가는 0~${room}개까지 고를 수 있어요.`, status: 400 };
  }

  if (extraPicks > 0 && settings.prefPickPrice <= 0) {
    return { ok: false, message: "선호 조건 추가 가격을 준비하고 있어요. 운영진에게 문의해 주세요.", status: 409 };
  }

  const replaced = await cancelWaitingPlanOrders(memberId);
  const amount   = plan.price + settings.prefPickPrice * extraPicks;

  return { ok: true, orderId: await createPlanOrder(memberId, plan, extraPicks, amount), replaced };
}

/** 매칭권 주문. 서로 매칭 희망인 분의 소개 행(상대가 나를 매칭 희망한 행, introductionId)에 대해서만 만들 수 있다. */
export async function placeMatchOrder(memberId: number, introductionId: number): Promise<OrderResult> {
  const settings = await getPaymentSettings();
  if (settings.matchTicketPrice <= 0) {
    return { ok: false, message: "매칭권 가격을 준비하고 있어요. 운영진에게 문의해 주세요.", status: 409 };
  }

  const orderId = await createMatchOrder(memberId, introductionId, settings.matchTicketPrice);

  return orderId === "invalid"
    ? { ok: false, message: "서로 매칭 희망인 분의 매칭권만 구매할 수 있어요.", status: 404 }
    : { ok: true, orderId };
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
    ? `이용권 ${order.planName ?? ""} (소개 ${order.profileCount}명${order.pickCount > 0 ? `, 선호 조건 ${order.pickCount}개 추가` : ""})`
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
