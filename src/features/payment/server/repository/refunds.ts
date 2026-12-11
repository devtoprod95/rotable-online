import "server-only";
import { MEMBER_STATUS, WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { PAID_MATCH_STATUSES } from "@/features/payment/domain/match-ticket";
import { TICKET_KIND, TICKET_STATUS, type TicketKind, type TicketStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { prisma } from "@/shared/server/prisma";
import { findReturnedMatchTickets } from "./match-tickets";
import { listPlanTickets } from "./quota";
import { TICKET_INCLUDE, type TicketRow, type TicketSearchType, ticketSearchWhere, toTicketRow } from "./tickets";

/** 매칭권 환불, 소개권 반환. 둘 다 이용권 한 장 단위로, payment_refunds 에 돌려준 금액·사유를 남기고 이용권(payment_tickets.status)을 refunded 로 바꾼다. */

// ───────────── 매칭권 환불 ─────────────

/**
 * 환불 대상 후보: 결제가 확인된 매칭권 중 운영진이 직접 처리할 것. confirmedAt 이 오래된 순.
 * 상대가 사지 않아 끝난 매칭권은 자동으로 되돌려주므로(findReturnedMatchTickets) 여기 없다.
 * 연결된 매칭은 서비스가 제공된 것이라 환불 대상이 아니다(REFUND_POLICY).
 * 남는 것은 보유분이 아닌 예전 결제(되돌려줄 매칭권이 없어 금액으로 처리)로 상대가 사지 않고 끝난 것뿐이다.
 */
export interface RefundCandidate {
  order:          TicketRow;
  partnerId:      number;
  partnerName:    string;
  partnerStatus:  string;             // 상대의 회원 상태(탈퇴 등)
  partnerOrder:   TicketStatus | null; // 상대 매칭권 주문 상태(없으면 null)
  refundable:     number;             // 더 돌려줄 수 있는 금액(findRefundable). 환불 창의 기본값
}

export async function listRefundCandidates(): Promise<RefundCandidate[]> {
  const orders = await prisma.paymentTicket.findMany({
    where:   { kind: TICKET_KIND.MATCH, status: TICKET_STATUS.CONFIRMED },
    include: { ...TICKET_INCLUDE, introduction: { select: { memberId: true, member: { select: { status: true, profile: { select: { name: true } } } } } } },
    orderBy: [{ confirmedAt: "asc" }, { id: "asc" }],
  });
  if (orders.length === 0) {
    return [];
  }

  // 상대의 매칭권은 "내가 상대를 매칭 희망한 행"(member_id = 나, target_id = 상대)을 가리킨다.
  const pairs = orders.flatMap((o) => (o.introduction ? [{ me: o.memberId, partner: o.introduction.memberId }] : []));
  const rows  = await prisma.matchIntroduction.findMany({
    where:  { OR: pairs.map((p) => ({ memberId: p.me, targetId: p.partner })) },
    select: { memberId: true, targetId: true, tickets: { where: { kind: TICKET_KIND.MATCH }, orderBy: { id: "desc" }, take: 1, select: { status: true } } },
  });
  const partnerOrder = new Map(rows.map((r) => [`${r.memberId}-${r.targetId}`, r.tickets[0] ? (r.tickets[0].status as TicketStatus) : null]));
  const returned     = new Set((await findReturnedMatchTickets(null)).map((r) => r.orderId));

  const candidates = orders.flatMap((o) => {
    if (o.introduction === null || returned.has(Number(o.id))) {
      return []; // 상대가 사지 않아 끝난 보유분 매칭권은 자동으로 돌려받았으므로(findReturnedMatchTickets) 환불할 것이 없다
    }

    const status        = partnerOrder.get(`${o.memberId}-${o.introduction.memberId}`) ?? null;
    const partnerClosed = o.introduction.member.status === MEMBER_STATUS.WITHDRAWN || o.introduction.member.status === MEMBER_STATUS.SUSPENDED;
    // 남는 것: 보유분이 아닌 예전 결제로 상대가 사지 않고 끝난 것. 연결된 매칭(두 분 모두 구매)은 서비스가 제공된 것이라 환불하지 않는다.
    const connected = status !== null && PAID_MATCH_STATUSES.includes(status);
    if (connected || !(o.purchaseId === null && partnerClosed)) {
      return [];
    }

    return [{
      order:         toTicketRow({ ...o, introduction: { memberId: o.introduction.memberId, member: { profile: o.introduction.member.profile } } }),
      partnerId:     Number(o.introduction.memberId),
      partnerName:   o.introduction.member.profile?.name ?? WITHDRAWN_NAME,
      partnerStatus: o.introduction.member.status,
      partnerOrder:  status,
    }];
  });
  const refundable = await findRefundable(candidates.map((c) => c.order.id));

  return candidates.map((c) => ({ ...c, refundable: refundable.get(c.order.id) ?? 0 }));
}

export interface RefundRow {
  id:          number;
  orderId:     number;
  memberId:    number;
  memberName:  string;
  kind:        TicketKind;     // match = 매칭권 환불, plan = 소개권 반환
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

/** 환불·반환 이력. kind 로 매칭권 환불 / 소개권 반환을 거르고, 주문 목록과 같은 기준(ticketSearchWhere)으로 회원·주문을 찾는다. */
export async function listRefunds(query: { sort: RefundSort; page: number; size: number; kind: TicketKind | null; searchType: TicketSearchType; q: string }): Promise<Paged<RefundRow>> {
  const where: Prisma.PaymentRefundWhereInput = { ticket: { ...(query.kind === null ? {} : { kind: query.kind }), ...ticketSearchWhere(query.searchType, query.q) } };
  const total = await prisma.paymentRefund.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentRefund.findMany({
    where,
    include: { admin: { select: { name: true } }, ticket: { include: TICKET_INCLUDE } },
    orderBy: REFUND_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return {
    items: rows.map((r) => {
      const order = toTicketRow(r.ticket);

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

/**
 * 환불·반환 한 건을 처리한다: 결제 완료(confirmed) 이용권을 refunded 로 바꾸고, 돌려준 금액(amount)과 사유를 payment_refunds 에 남긴다.
 * 돌려준 금액의 원본은 payment_refunds.amount 하나다(매출의 환불 합계가 이 값을 읽는다). 받은 금액의 원본은 결제(payment_purchases.amount)라,
 * 같은 결제에서 나온 이용권(매칭권 여러 장)의 환불 합계가 받은 금액을 넘지 않게 한다. 결제 기록이 없는 예전 이용권은 돌려줄 금액이 0원이다.
 * 대상이 아니면 null, 금액이 넘으면 { over: 남은 금액 }.
 */
async function refundOrder(kind: TicketKind, orderId: number, reason: string, amount: number, adminId: number): Promise<TicketRow | null | { over: number }> {
  // 같은 결제의 다른 이용권을 동시에 환불해도 합계가 넘지 않게 직렬화한다.
  return prisma.$transaction(async (tx) => {
    const order = await tx.paymentTicket.findFirst({ where: { id: orderId, kind, status: TICKET_STATUS.CONFIRMED }, select: { purchaseId: true, purchase: { select: { amount: true } } } });
    if (order === null) {
      return null;
    }

    const refundable = refundableOf(order.purchase?.amount ?? 0, order.purchaseId === null ? 0 : (await tx.paymentRefund.aggregate({ where: { ticket: { purchaseId: order.purchaseId } }, _sum: { amount: true } }))._sum.amount ?? 0);
    if (amount > refundable) {
      return { over: refundable };
    }

    const { count } = await tx.paymentTicket.updateMany({ where: { id: orderId, status: TICKET_STATUS.CONFIRMED }, data: { status: TICKET_STATUS.REFUNDED } });
    if (count === 0) {
      return null;
    }

    await tx.paymentRefund.create({ data: { ticketId: orderId, amount, reason, adminId } });

    const row = await tx.paymentTicket.findUnique({ where: { id: orderId }, include: TICKET_INCLUDE });

    return row ? toTicketRow(row) : null;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

/** 매칭권 환불. 연결되지 못한 매칭권을 운영진이 처리한다. */
export const refundMatchOrder = (orderId: number, reason: string, amount: number, adminId: number) => refundOrder(TICKET_KIND.MATCH, orderId, reason, amount, adminId);

/**
 * 소개권 반환(잘못 지급했거나 환불한 소개권을 되돌림). 소개 수는 결제 완료 주문만 세므로(quota.ts) 반환하면 받을 수 있는 소개 수에서 빠진다. 이미 받은 소개는 그대로 남는다.
 * 잘못 지급해 돌려준 돈이 없으면 금액 0 으로 남긴다.
 */
export const refundPlanOrder = (orderId: number, reason: string, amount: number, adminId: number) => refundOrder(TICKET_KIND.PLAN, orderId, reason, amount, adminId);

/** 이 이용권에서 더 돌려줄 수 있는 금액을 화면에 보여 줄 때 쓴다(기본값). 계산 규칙은 refundableOf 한 곳. */
export async function findRefundable(orderIds: number[]): Promise<Map<number, number>> {
  const orders = await prisma.paymentTicket.findMany({ where: { id: { in: orderIds } }, select: { id: true, purchaseId: true, purchase: { select: { amount: true } } } });
  const purchaseIds = orders.flatMap((o) => (o.purchaseId === null ? [] : [o.purchaseId]));
  const refunds  = purchaseIds.length === 0 ? [] : await prisma.paymentRefund.findMany({ where: { ticket: { purchaseId: { in: purchaseIds } } }, select: { amount: true, ticket: { select: { purchaseId: true } } } });
  const used     = new Map<string, number>();
  for (const r of refunds) {
    used.set(String(r.ticket.purchaseId), (used.get(String(r.ticket.purchaseId)) ?? 0) + r.amount);
  }

  return new Map(orders.map((o) => [Number(o.id), refundableOf(o.purchase?.amount ?? 0, o.purchaseId === null ? 0 : (used.get(String(o.purchaseId)) ?? 0))]));
}

/** 더 돌려줄 수 있는 금액 = 받은 금액 - 이미 돌려준 금액(0 미만이면 0). */
const refundableOf = (paid: number, refunded: number): number => Math.max(0, paid - refunded);

/**
 * 관리자 화면의 "가진 소개권"(반환 창). 소개권 목록에 더 돌려줄 수 있는 금액을 붙인다.
 * 평생소개권의 남은 수 Infinity 는 클라이언트·JSON 으로 못 넘겨 -1 로 보낸다.
 */
export async function listHeldTickets(memberId: number) {
  const tickets    = await listPlanTickets(memberId);
  const refundable = await findRefundable(tickets.map((t) => t.orderId));

  return tickets.map((t) => ({ ...t, remaining: Number.isFinite(t.remaining) ? t.remaining : -1, refundable: refundable.get(t.orderId) ?? 0 }));
}
