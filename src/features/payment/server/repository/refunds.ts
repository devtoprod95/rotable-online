import "server-only";
import { MEMBER_STATUS, WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { PAID_MATCH_STATUSES } from "@/features/payment/domain/match-ticket";
import { ORDER_KIND, ORDER_STATUS, type OrderKind, type OrderStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { prisma } from "@/shared/server/prisma";
import { findReturnedMatchTickets } from "./match-tickets";
import { ORDER_INCLUDE, type OrderRow, type OrderSearchType, orderSearchWhere, toOrderRow } from "./orders";

/** 매칭권 환불, 소개권 반환(운영진이 지급·판매한 소개권을 되돌림). 둘 다 payment_refunds 에 사유를 남기고 주문을 refunded 로 바꾼다. */

// ───────────── 매칭권 환불 ─────────────

/**
 * 환불 대상 후보: 결제가 확인된 매칭권 중 운영진이 직접 처리할 것. confirmedAt 이 오래된 순.
 * 상대가 사지 않아 끝난 매칭권은 자동으로 되돌려주므로(findReturnedMatchTickets) 여기 없다.
 * 연결된 매칭은 서비스가 제공된 것이라 환불 대상이 아니다(REFUND_POLICY).
 * 남는 것은 보유분이 아닌 예전 결제(되돌려줄 매칭권이 없어 금액으로 처리)로 상대가 사지 않고 끝난 것뿐이다.
 */
export interface RefundCandidate {
  order:          OrderRow;
  partnerId:      number;
  partnerName:    string;
  partnerStatus:  string;             // 상대의 회원 상태(탈퇴 등)
  partnerOrder:   OrderStatus | null; // 상대 매칭권 주문 상태(없으면 null)
}

export async function listRefundCandidates(): Promise<RefundCandidate[]> {
  const orders = await prisma.paymentOrder.findMany({
    where:   { kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED },
    include: { ...ORDER_INCLUDE, introduction: { select: { memberId: true, member: { select: { status: true, profile: { select: { name: true } } } } } } },
    orderBy: [{ confirmedAt: "asc" }, { id: "asc" }],
  });
  if (orders.length === 0) {
    return [];
  }

  // 상대의 매칭권은 "내가 상대를 매칭 희망한 행"(member_id = 나, target_id = 상대)을 가리킨다.
  const pairs = orders.flatMap((o) => (o.introduction ? [{ me: o.memberId, partner: o.introduction.memberId }] : []));
  const rows  = await prisma.matchIntroduction.findMany({
    where:  { OR: pairs.map((p) => ({ memberId: p.me, targetId: p.partner })) },
    select: { memberId: true, targetId: true, orders: { where: { kind: ORDER_KIND.MATCH }, orderBy: { id: "desc" }, take: 1, select: { status: true } } },
  });
  const partnerOrder = new Map(rows.map((r) => [`${r.memberId}-${r.targetId}`, r.orders[0] ? (r.orders[0].status as OrderStatus) : null]));
  const returned     = new Set((await findReturnedMatchTickets(null)).map((r) => r.orderId));

  return orders.flatMap((o) => {
    if (o.introduction === null || returned.has(Number(o.id))) {
      return []; // 상대가 사지 않아 끝난 보유분 매칭권은 자동으로 돌려받았으므로(findReturnedMatchTickets) 환불할 것이 없다
    }

    const status        = partnerOrder.get(`${o.memberId}-${o.introduction.memberId}`) ?? null;
    const partnerClosed = o.introduction.member.status === MEMBER_STATUS.WITHDRAWN || o.introduction.member.status === MEMBER_STATUS.SUSPENDED;
    // 남는 것: 보유분이 아닌 예전 결제로 상대가 사지 않고 끝난 것. 연결된 매칭(두 분 모두 구매)은 서비스가 제공된 것이라 환불하지 않는다.
    const connected = status !== null && PAID_MATCH_STATUSES.includes(status);
    if (connected || !(o.grantId === null && partnerClosed)) {
      return [];
    }

    return [{
      order:         toOrderRow({ ...o, introduction: { memberId: o.introduction.memberId, member: { profile: o.introduction.member.profile } } }),
      partnerId:     Number(o.introduction.memberId),
      partnerName:   o.introduction.member.profile?.name ?? WITHDRAWN_NAME,
      partnerStatus: o.introduction.member.status,
      partnerOrder:  status,
    }];
  });
}

export interface RefundRow {
  id:          number;
  orderId:     number;
  memberId:    number;
  memberName:  string;
  kind:        OrderKind;     // match = 매칭권 환불, plan = 소개권 반환
  planName:    string | null; // 소개권 반환의 소개권 이름
  counterpart: string | null;
  amount:      number;
  reason:      string;
  adminName:   string | null; // 처리한 관리자. 계정이 지워졌으면 null
  createdAt:   Date;
}

/** 환불 이력 정렬 (기본 newest). */
export type RefundSort = "newest" | "oldest" | "amount";

const REFUND_ORDER: Record<RefundSort, Prisma.PaymentRefundOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  amount: [{ amount: "desc" }, { id: "desc" }],
};

/** 환불·반환 이력. kind 로 매칭권 환불 / 소개권 반환을 거르고, 주문 목록과 같은 기준(orderSearchWhere)으로 회원·주문을 찾는다. */
export async function listRefunds(query: { sort: RefundSort; page: number; size: number; kind: OrderKind | null; searchType: OrderSearchType; q: string }): Promise<Paged<RefundRow>> {
  const where: Prisma.PaymentRefundWhereInput = { order: { ...(query.kind === null ? {} : { kind: query.kind }), ...orderSearchWhere(query.searchType, query.q) } };
  const total = await prisma.paymentRefund.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentRefund.findMany({
    where,
    include: { admin: { select: { name: true } }, order: { include: ORDER_INCLUDE } },
    orderBy: REFUND_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return {
    items: rows.map((r) => {
      const order = toOrderRow(r.order);

      return {
        id:          Number(r.id),
        orderId:     order.id,
        memberId:    order.memberId,
        memberName:  order.memberName,
        kind:        order.kind,
        planName:    order.planName,
        counterpart: order.counterpart,
        amount:      r.amount,
        reason:      r.reason,
        adminName:   r.admin?.name ?? null,
        createdAt:   r.createdAt,
      };
    }),
    total,
    page,
    size: query.size,
  };
}

/** 매칭권을 환불 처리한다: 결제 완료(confirmed) 매칭권만 refunded 로 바꾸고 사유를 남긴다. 이미 환불했거나 대상이 아니면 null. */
export async function refundMatchOrder(orderId: number, reason: string, adminId: number): Promise<OrderRow | null> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.paymentOrder.findFirst({ where: { id: orderId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED }, select: { amount: true } });
    if (order === null) {
      return null;
    }

    const { count } = await tx.paymentOrder.updateMany({ where: { id: orderId, status: ORDER_STATUS.CONFIRMED }, data: { status: ORDER_STATUS.REFUNDED } });
    if (count === 0) {
      return null;
    }

    await tx.paymentRefund.create({ data: { orderId, amount: order.amount, reason, adminId } });

    const row = await tx.paymentOrder.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });

    return row ? toOrderRow(row) : null;
  });
}

/**
 * 소개권을 반환 처리한다(잘못 지급했거나 환불한 소개권을 되돌림): 결제 완료(confirmed) 소개권 주문을 refunded 로 바꾸고 사유를 남긴다.
 * 소개 수는 결제 완료 주문만 세므로(quota.ts) 반환하면 받을 수 있는 소개 수에서 빠진다. 이미 받은 소개는 그대로 남는다.
 * 금액은 주문 금액(운영진 지급은 0원)을 그대로 기록한다. 실제 송금이 있으면 운영진이 따로 한다. 대상이 아니면 null.
 */
export async function refundPlanOrder(orderId: number, reason: string, adminId: number): Promise<OrderRow | null> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.paymentOrder.findFirst({ where: { id: orderId, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED }, select: { amount: true } });
    if (order === null) {
      return null;
    }

    const { count } = await tx.paymentOrder.updateMany({ where: { id: orderId, status: ORDER_STATUS.CONFIRMED }, data: { status: ORDER_STATUS.REFUNDED } });
    if (count === 0) {
      return null;
    }

    await tx.paymentRefund.create({ data: { orderId, amount: order.amount, reason, adminId } });

    const row = await tx.paymentOrder.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });

    return row ? toOrderRow(row) : null;
  });
}
