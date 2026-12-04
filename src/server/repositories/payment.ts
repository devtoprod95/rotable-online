import "server-only";
import { MEMBER_STATUS, WITHDRAWN_NAME } from "@/domain/member-options";
import { PAID_MATCH_STATUSES } from "@/domain/match-ticket";
import { ORDER_KIND, ORDER_STATUS, INTRO_RESPONSE, INTRO_SOURCE, OPEN_EVENT_REASON, type OrderKind, type OrderStatus } from "@/domain/payment";
import type { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/lib/pagination";
import { prisma } from "@/server/prisma";

/**
 * 이용권·결제 저장소(Prisma). 테이블명(ticket_*, payment_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 회원이 받을 수 있는 소개 수(잔여)는 저장하지 않고 computeQuota 가 계산한다: 결제 완료된 이용권(운영진 지급 포함)의 소개 수 합계 - 운영진이 소개한 건수(source=admin).
 */

export interface PlanRow {
  id:           number;
  name:         string;
  profileCount: number;
  price:        number;
}

export interface PaymentSettings {
  matchTicketPrice: number;
  bankName:         string;
  bankAccount:      string;
  bankHolder:       string;
  prefPickPrice:    number;  // 선호 조건 1개 추가 가격(원)
  openEventEnabled: boolean; // 오픈 기념 이벤트: 승인할 때 첫 이용권(Basic)을 무료로 자동 지급
}

export interface OrderRow {
  id:             number;
  memberId:       number;
  memberName:     string;
  memberPhone:    string;
  kind:           OrderKind;
  status:         OrderStatus;
  amount:         number;
  profileCount:   number;
  pickCount:      number;        // 이용권과 함께 산 선호 조건 추가 개수
  planName:       string | null; // 이용권 주문의 이용권 이름
  counterpart:    string | null; // 매칭권 주문의 상대 이름(운영진이 결제·환불을 확인할 때 필요)
  counterpartId:  number | null; // 매칭권 주문의 상대 회원
  introductionId: number | null;
  grantReason:    string | null; // 운영진이 지급한 주문의 명목. NULL = 회원이 직접 산 주문
  createdAt:      Date;
  reportedAt:     Date | null;
  confirmedAt:    Date | null;
  cancelledAt:    Date | null;
}

const ORDER_INCLUDE = {
  member:       { select: { phone: true, profile: { select: { name: true } } } },
  plan:         { select: { name: true } },
  grant:        { select: { reason: true } },
  introduction: { select: { memberId: true, member: { select: { profile: { select: { name: true } } } } } },
} satisfies Prisma.PaymentOrderInclude;

type OrderWithRelations = Prisma.PaymentOrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function toOrderRow(row: OrderWithRelations): OrderRow {
  return {
    id:             Number(row.id),
    memberId:       Number(row.memberId),
    memberName:     row.member.profile?.name ?? WITHDRAWN_NAME, // 프로필이 없는 것은 탈퇴한 회원뿐이다
    memberPhone:    row.member.phone,
    kind:           row.kind as OrderKind,
    status:         row.status as OrderStatus,
    amount:         row.amount,
    profileCount:   row.profileCount,
    pickCount:      row.pickCount,
    planName:       row.plan?.name ?? null,
    counterpart:    row.introduction ? (row.introduction.member.profile?.name ?? WITHDRAWN_NAME) : null,
    counterpartId:  row.introduction ? Number(row.introduction.memberId) : null,
    introductionId: row.introductionId === null ? null : Number(row.introductionId),
    grantReason:    row.grant?.reason ?? null,
    createdAt:      row.createdAt,
    reportedAt:     row.reportedAt,
    confirmedAt:    row.confirmedAt,
    cancelledAt:    row.cancelledAt,
  };
}

export async function listPlans(): Promise<PlanRow[]> {
  const rows = await prisma.ticketPlan.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });

  return rows.map((r) => ({ id: Number(r.id), name: r.name, profileCount: r.profileCount, price: r.price }));
}

export async function findPlan(id: number): Promise<PlanRow | null> {
  const row = await prisma.ticketPlan.findUnique({ where: { id } });

  return row ? { id: Number(row.id), name: row.name, profileCount: row.profileCount, price: row.price } : null;
}

/** 결제 설정(한 행). 행이 없으면 DB 기본값으로 만든다. */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  const row = await prisma.paymentSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  return { matchTicketPrice: row.matchTicketPrice, bankName: row.bankName, bankAccount: row.bankAccount, bankHolder: row.bankHolder, prefPickPrice: row.prefPickPrice, openEventEnabled: row.openEventEnabled };
}

/** 결제 설정과 이용권 가격을 한 번에 저장한다. */
export async function updatePaymentSettings(settings: PaymentSettings, planPrices: { id: number; price: number }[]): Promise<void> {
  await prisma.$transaction([
    prisma.paymentSetting.upsert({ where: { id: 1 }, update: settings, create: { id: 1, ...settings } }),
    ...planPrices.map((p) => prisma.ticketPlan.update({ where: { id: p.id }, data: { price: p.price } })),
  ]);
}

export interface Quota {
  granted:   number; // 받을 수 있는 소개 수 = 결제 완료된 이용권의 소개 수 합
  used:      number; // 지금까지 소개받은 수
  remaining: number;
}

type Db = Pick<typeof prisma, "paymentOrder" | "matchIntroduction">;

/** 소개 수 계산 결과에 마지막으로 소개받은 시각을 더한 것(회원 목록의 "소개 필요" 판정용). NULL = 소개받은 적 없음. */
export interface MemberQuota extends Quota {
  lastIntroAt: Date | null;
}

/**
 * 소개 수 계산. 판정 규칙은 여기 한 곳이다(회원 화면·관리자 화면·소개 만들기 트랜잭션·회원 목록이 같이 쓴다). db 에 트랜잭션을 넘길 수 있다.
 * 받을 수 있는 수 = 결제 완료된 이용권 주문의 profile_count 합(운영진 지급 이용권도 같은 주문), 남은 수 = 받을 수 있는 수 - 소개받은 건수.
 * 여러 회원을 한 번에 계산한다(테이블마다 groupBy 한 번). 마지막 소개 시각은 match_introductions 의 가장 최근 created_at 이다.
 */
export async function computeQuotas(db: Db, memberIds: number[]): Promise<Map<number, MemberQuota>> {
  const result = new Map<number, MemberQuota>(memberIds.map((id) => [id, { granted: 0, used: 0, remaining: 0, lastIntroAt: null }]));
  if (memberIds.length === 0) {
    return result;
  }

  const [plans, used] = await Promise.all([
    db.paymentOrder.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED }, _sum: { profileCount: true } }),
    // 나를 선택한 분에게 직접 답한 행(source=reply)은 운영진 소개가 아니라서 세지 않는다.
    db.matchIntroduction.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, source: INTRO_SOURCE.ADMIN }, _count: { _all: true }, _max: { createdAt: true } }),
  ]);

  const planSum = new Map(plans.map((r) => [Number(r.memberId), r._sum.profileCount ?? 0]));
  const usedBy  = new Map(used.map((r) => [Number(r.memberId), { count: r._count._all, last: r._max.createdAt }]));

  for (const id of memberIds) {
    const granted  = planSum.get(id) ?? 0;
    const usedRow  = usedBy.get(id);
    const count    = usedRow?.count ?? 0;

    result.set(id, { granted, used: count, remaining: Math.max(0, granted - count), lastIntroAt: usedRow?.last ?? null });
  }

  return result;
}

export async function computeQuota(db: Db, memberId: number): Promise<Quota> {
  const { granted, used, remaining } = (await computeQuotas(db, [memberId])).get(memberId)!;

  return { granted, used, remaining };
}

export const getQuota = (memberId: number): Promise<Quota> => computeQuota(prisma, memberId);

/**
 * 이용권 한 장(결제 완료된 이용권 주문). 이용권마다 소개 수와 선호 조건 추가 개수가 따로 움직인다.
 * 소개는 먼저 받은 이용권부터 차례로 쓴다(저장하지 않고 소개받은 건수를 오래된 이용권부터 채워 계산한다).
 */
export interface PlanTicket {
  orderId:   number;
  name:      string;
  total:     number;  // 이 이용권의 소개 수
  remaining: number;  // 이 이용권에 남은 소개 수
  pickCount: number;  // 이 이용권과 함께 받은 선호 조건 추가 개수
  reason:    string | null; // 운영진이 지급한 이용권의 명목. NULL = 회원이 직접 산 이용권
  active:    boolean; // 지금 쓰는 이용권(남은 소개가 있는 가장 오래된 것)
}

/** 결제 완료된 이용권 목록(받은 순). 지금 쓰는 이용권이 없으면(모두 소진) 가장 최근 이용권을 active 로 본다. */
export async function listPlanTickets(memberId: number): Promise<PlanTicket[]> {
  const [orders, used] = await Promise.all([
    prisma.paymentOrder.findMany({
      where:   { memberId, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED },
      orderBy: [{ confirmedAt: "asc" }, { id: "asc" }],
      select:  { id: true, profileCount: true, pickCount: true, plan: { select: { name: true } }, grant: { select: { reason: true } } },
    }),
    prisma.matchIntroduction.count({ where: { memberId, source: INTRO_SOURCE.ADMIN } }),
  ]);

  let left = used;
  const tickets = orders.map((o) => {
    const consumed = Math.min(left, o.profileCount);

    left -= consumed;

    return { orderId: Number(o.id), name: o.plan?.name ?? "", total: o.profileCount, remaining: o.profileCount - consumed, pickCount: o.pickCount, reason: o.grant?.reason ?? null, active: false };
  });

  const current = tickets.find((t) => t.remaining > 0) ?? tickets[tickets.length - 1];
  if (current) {
    current.active = true;
  }

  return tickets;
}

/** 지금 쓰는 이용권에 남은 소개 수. 이용권이 없으면 0. 운영진은 한 번에 이 수까지만 소개한다(다음 이용권은 선호 조건 개수가 다를 수 있어 따로 소개한다). */
export async function getActiveTicketRemaining(memberId: number): Promise<number> {
  return (await listPlanTickets(memberId)).find((t) => t.active)?.remaining ?? 0;
}

export interface CurrentPlan {
  name:      string;
  pickCount: number; // 지금 쓰는 이용권의 선호 조건 추가 개수
}

/** 지금 이용권: 지금 쓰는 이용권(listPlanTickets 의 active). 없으면 null. 선호 조건을 고를 수 있는 개수도 이 이용권으로 정한다. */
export async function getCurrentPlan(memberId: number): Promise<CurrentPlan | null> {
  const current = (await listPlanTickets(memberId)).find((t) => t.active);

  return current ? { name: current.name, pickCount: current.pickCount } : null;
}

/** 아직 끝나지 않은(결제 대기·결제 확인 중) 가장 최근 이용권 주문. 없으면 null. 홈의 결제 상태 표시에 쓴다. */
export async function findOpenPlanOrder(memberId: number): Promise<{ id: number; status: OrderStatus } | null> {
  const row = await prisma.paymentOrder.findFirst({
    where:   { memberId, kind: ORDER_KIND.PLAN, status: { in: [ORDER_STATUS.WAITING, ORDER_STATUS.REPORTED] } },
    orderBy: { id: "desc" },
    select:  { id: true, status: true },
  });

  return row ? { id: Number(row.id), status: row.status as OrderStatus } : null;
}

/** 결제 대기(아직 입금 완료를 누르지 않은) 이용권 주문을 모두 취소한다. 새 이용권을 주문할 때 예전 주문을 정리한다. 취소한 수를 돌려준다. */
export async function cancelWaitingPlanOrders(memberId: number): Promise<number> {
  const { count } = await prisma.paymentOrder.updateMany({
    where: { memberId, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.WAITING },
    data:  { status: ORDER_STATUS.CANCELLED, cancelledAt: new Date() },
  });

  return count;
}

/** 이용권 주문을 만든다(선호 조건 추가 개수 포함). 금액·소개 수·추가 개수는 이 시점 값을 남긴다. */
export async function createPlanOrder(memberId: number, plan: PlanRow, pickCount: number, amount: number): Promise<number> {
  const row = await prisma.paymentOrder.create({
    data:   { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, profileCount: plan.profileCount, pickCount, amount },
    select: { id: true },
  });

  return Number(row.id);
}

/**
 * 매칭권 주문을 만든다. 서로 매칭 희망일 때만 살 수 있다: introductionId 는 상대가 나를 매칭 희망한 행이고, 나도 상대를 매칭 희망했어야 한다.
 * 이미 취소되지 않은 주문이 있으면 그 주문 id 를 돌려준다. 내가 살 수 없는 소개면 "invalid".
 */
export async function createMatchOrder(memberId: number, introductionId: number, amount: number): Promise<number | "invalid"> {
  // 탈퇴한 회원과는 이어질 수 없으므로 매칭권을 팔지 않는다.
  const intro = await prisma.matchIntroduction.findFirst({
    where:  {
      id:       introductionId,
      targetId: memberId,
      response: INTRO_RESPONSE.OK,
      member:   { status: { not: MEMBER_STATUS.WITHDRAWN }, introducedTo: { some: { memberId, response: INTRO_RESPONSE.OK } } }, // 나도 매칭 희망함(서로 매칭 희망)
    },
    select: { id: true },
  });
  if (intro === null) {
    return "invalid";
  }

  const existing = await prisma.paymentOrder.findFirst({
    where:  { memberId, kind: ORDER_KIND.MATCH, introductionId, status: { not: ORDER_STATUS.CANCELLED } },
    select: { id: true },
  });
  if (existing !== null) {
    return Number(existing.id);
  }

  const row = await prisma.paymentOrder.create({ data: { memberId, kind: ORDER_KIND.MATCH, introductionId, amount }, select: { id: true } });

  return Number(row.id);
}

export async function findOrderForMember(orderId: number, memberId: number): Promise<OrderRow | null> {
  const row = await prisma.paymentOrder.findFirst({ where: { id: orderId, memberId }, include: ORDER_INCLUDE });

  return row ? toOrderRow(row) : null;
}

export async function listOrdersForMember(memberId: number): Promise<OrderRow[]> {
  const rows = await prisma.paymentOrder.findMany({ where: { memberId }, include: ORDER_INCLUDE, orderBy: { id: "desc" }, take: 30 });

  return rows.map(toOrderRow);
}

/** 회원이 입금 완료를 누른다. 입금 대기 상태일 때만 바뀐다. */
export async function reportOrder(orderId: number, memberId: number): Promise<boolean> {
  const { count } = await prisma.paymentOrder.updateMany({
    where: { id: orderId, memberId, status: ORDER_STATUS.WAITING },
    data:  { status: ORDER_STATUS.REPORTED, reportedAt: new Date() },
  });

  return count > 0;
}

/** 회원이 아직 입금하지 않은 주문을 취소한다. */
export async function cancelOrderForMember(orderId: number, memberId: number): Promise<boolean> {
  const { count } = await prisma.paymentOrder.updateMany({
    where: { id: orderId, memberId, status: ORDER_STATUS.WAITING },
    data:  { status: ORDER_STATUS.CANCELLED, cancelledAt: new Date() },
  });

  return count > 0;
}

/** 주문 목록 정렬 (기본 newest). amount 는 금액이 큰 순. */
export type OrderSort = "newest" | "oldest" | "amount";

const ORDER_ORDER: Record<OrderSort, Prisma.PaymentOrderOrderByWithRelationInput[]> = {
  newest: [{ id: "desc" }],
  oldest: [{ id: "asc" }],
  amount: [{ amount: "desc" }, { id: "desc" }],
};

export async function listOrdersForAdmin(query: { status: OrderStatus | null; sort: OrderSort; page: number; size: number }): Promise<Paged<OrderRow>> {
  const where: Prisma.PaymentOrderWhereInput = query.status === null ? {} : { status: query.status };
  const total = await prisma.paymentOrder.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentOrder.findMany({
    where,
    include: ORDER_INCLUDE,
    orderBy: ORDER_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return { items: rows.map(toOrderRow), total, page, size: query.size };
}

/** 운영진이 입금을 확인한다(입금 대기·입금 확인 중 → 결제 완료). 이미 확인·취소된 주문이면 null. 알림용으로 주문을 돌려준다. */
export async function confirmOrder(orderId: number): Promise<OrderRow | null> {
  const { count } = await prisma.paymentOrder.updateMany({
    where: { id: orderId, status: { in: [ORDER_STATUS.WAITING, ORDER_STATUS.REPORTED] } },
    data:  { status: ORDER_STATUS.CONFIRMED, confirmedAt: new Date() },
  });
  if (count === 0) {
    return null;
  }

  const row = await prisma.paymentOrder.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });

  return row ? toOrderRow(row) : null;
}

/**
 * 매칭권 주문(order)의 상대도 이 매칭에서 매칭권 결제가 확인됐는가(두 분 모두 결제 → 연락처 공개).
 * 상대의 주문은 내 소개 행(member=나, target=상대)을 가리킨다. 결제 확인 알림을 고를 때 쓴다.
 */
export async function isCounterpartMatchPaid(order: OrderRow): Promise<boolean> {
  if (order.kind !== ORDER_KIND.MATCH || order.counterpartId === null) {
    return false;
  }

  const count = await prisma.paymentOrder.count({
    where: { memberId: order.counterpartId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED, introduction: { memberId: order.memberId, targetId: order.counterpartId } },
  });

  return count > 0;
}

/** 운영진이 주문을 취소한다. 결제 완료된 주문은 취소하지 않는다. */
export async function cancelOrder(orderId: number): Promise<boolean> {
  const { count } = await prisma.paymentOrder.updateMany({
    where: { id: orderId, status: { in: [ORDER_STATUS.WAITING, ORDER_STATUS.REPORTED] } },
    data:  { status: ORDER_STATUS.CANCELLED, cancelledAt: new Date() },
  });

  return count > 0;
}

export async function findOrderById(orderId: number): Promise<OrderRow | null> {
  const row = await prisma.paymentOrder.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });

  return row ? toOrderRow(row) : null;
}

// ───────────── 매칭권 환불 ─────────────

/** 환불 대상 후보: 결제가 확인된 매칭권 중 상대가 아직 매칭권을 사지 않은 것. confirmedAt 이 오래된 순(오래 기다린 분이 먼저). */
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
    select: { memberId: true, targetId: true, orders: { where: { kind: ORDER_KIND.MATCH, status: { not: ORDER_STATUS.CANCELLED } }, orderBy: { id: "desc" }, take: 1, select: { status: true } } },
  });
  const partnerOrder = new Map(rows.map((r) => [`${r.memberId}-${r.targetId}`, r.orders[0] ? (r.orders[0].status as OrderStatus) : null]));

  return orders.flatMap((o) => {
    if (o.introduction === null) {
      return [];
    }

    const status = partnerOrder.get(`${o.memberId}-${o.introduction.memberId}`) ?? null;
    if (status !== null && PAID_MATCH_STATUSES.includes(status)) {
      return []; // 상대도 샀으면 연결 대상이지 환불 대상이 아니다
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

export async function listRefunds(query: { sort: RefundSort; page: number; size: number }): Promise<Paged<RefundRow>> {
  const total = await prisma.paymentRefund.count();
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentRefund.findMany({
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

// ───────────── 운영진 지급(이용권+선호 조건 개수, 매칭권 보유 수) ─────────────

/** 지급 내용. 이용권은 선호 조건 추가 개수까지 묶어 주고, 매칭권은 장수(보유 수)로 준다. */
export type GrantInput =
  | { kind: typeof ORDER_KIND.PLAN;  planId: number; pickCount: number }
  | { kind: typeof ORDER_KIND.MATCH; quantity: number };

export interface GrantRow {
  id:        number;
  kind:      OrderKind;
  planName:  string | null;
  pickCount: number;
  quantity:  number;
  reason:    string;
  adminName: string | null; // NULL = 시스템(오픈 기념 이벤트 등)
  createdAt: Date;
}

/** 이용권 지급 한 건: 지급 행과 0원·결제 완료 주문을 함께 만든다. 소개 수·선호 조건 개수는 기존처럼 주문으로 계산된다. */
async function createPlanGrant(tx: Prisma.TransactionClient, memberId: number, plan: PlanRow, pickCount: number, reason: string, adminId: number | null): Promise<void> {
  const grant = await tx.paymentGrant.create({
    data:   { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, pickCount, reason, adminId },
    select: { id: true },
  });

  await tx.paymentOrder.create({
    data: { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, grantId: grant.id, profileCount: plan.profileCount, pickCount, amount: 0, status: ORDER_STATUS.CONFIRMED, confirmedAt: new Date() },
  });
}

/**
 * 승인 완료 회원들에게 지급한다(승인 완료가 아닌 회원은 건너뛴다). 지급한 수와 건너뛴 수를 돌려준다. 이용권이 없으면 "no_plan".
 * 매칭권은 지급 뒤 바로 보유분을 써서, 이미 서로 매칭 희망인데 매칭권이 없어 묶여 있던 회원을 풀어 준다.
 */
export async function grantToMembers(memberIds: number[], input: GrantInput, reason: string, adminId: number): Promise<{ granted: number; skipped: number } | "no_plan"> {
  const plan = input.kind === ORDER_KIND.PLAN ? await findPlan(input.planId) : null;
  if (input.kind === ORDER_KIND.PLAN && plan === null) {
    return "no_plan";
  }

  const active = (await prisma.memberAccount.findMany({ where: { id: { in: memberIds }, status: MEMBER_STATUS.ACTIVE }, select: { id: true } })).map((m) => Number(m.id));

  await prisma.$transaction(async (tx) => {
    for (const memberId of active) {
      if (input.kind === ORDER_KIND.PLAN) {
        await createPlanGrant(tx, memberId, plan!, input.pickCount, reason, adminId);
      } else {
        await tx.paymentGrant.create({ data: { memberId, kind: ORDER_KIND.MATCH, quantity: input.quantity, reason, adminId } });
      }
    }
  });

  if (input.kind === ORDER_KIND.MATCH) {
    for (const memberId of active) {
      await applyHeldTickets(memberId);
    }
  }

  return { granted: active.length, skipped: memberIds.length - active.length };
}

/**
 * 오픈 기념 이벤트 지급: 이용권 주문이 한 번도 없는 회원에게 첫 번째 이용권(정렬 순서가 가장 앞, Basic)을 지급한다(명목 OPEN_EVENT_REASON, 지급자 없음).
 * 이미 이용권 주문이 있거나(최초 1회) 이용권이 없으면 아무것도 하지 않고 false. 같은 회원에게 두 번 지급되지 않도록 한 트랜잭션에서 확인한다.
 */
export async function grantOpenEventPlan(memberId: number): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    if ((await tx.paymentOrder.count({ where: { memberId, kind: ORDER_KIND.PLAN } })) > 0) {
      return false;
    }

    const plan = await tx.ticketPlan.findFirst({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
    if (plan === null) {
      return false;
    }

    await createPlanGrant(tx, memberId, { id: Number(plan.id), name: plan.name, profileCount: plan.profileCount, price: plan.price }, 0, OPEN_EVENT_REASON, null);

    return true;
  });
}

export interface MatchTicketBalance {
  granted:   number; // 운영진이 지급한 매칭권 합계
  used:      number; // 그중 서로 매칭 희망에 쓴 수(결제 완료 상태인 보유분 주문)
  remaining: number;
}

/** 보유 매칭권. 저장하지 않고 계산한다: 지급 합계 - 보유분으로 처리된 결제 완료 매칭권 주문 수(환불하면 한 장이 돌아온다). */
export async function getMatchTicketBalance(memberId: number): Promise<MatchTicketBalance> {
  const [sum, used] = await Promise.all([
    prisma.paymentGrant.aggregate({ where: { memberId, kind: ORDER_KIND.MATCH }, _sum: { quantity: true } }),
    prisma.paymentOrder.count({ where: { memberId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED, grantId: { not: null } } }),
  ]);
  const granted = sum._sum.quantity ?? 0;

  return { granted, used, remaining: Math.max(0, granted - used) };
}

/**
 * 보유 매칭권을 쓴다. 서로 매칭 희망인데 내 매칭권 결제가 없는 소개(오래된 순)마다 보유분 한 장으로 0원·결제 완료 주문을 만든다.
 * 입금 대기 주문이 이미 있으면 그 주문을 보유분 주문으로 바꾼다(결제 확인 중인 주문은 그대로 둔다). 쓴 장수를 돌려준다.
 * 서로 매칭 희망이 된 직후와 매칭권을 지급한 직후에 부른다. 여러 번 불러도 같은 소개에 두 번 쓰지 않는다.
 */
export async function applyHeldTickets(memberId: number): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const member = await tx.memberAccount.findUnique({ where: { id: memberId }, select: { status: true } });
    if (member?.status !== MEMBER_STATUS.ACTIVE) {
      return 0;
    }

    const grants = await tx.paymentGrant.findMany({
      where:   { memberId, kind: ORDER_KIND.MATCH },
      orderBy: { id: "asc" },
      select:  { id: true, quantity: true, _count: { select: { orders: { where: { status: ORDER_STATUS.CONFIRMED } } } } },
    });
    const free = grants.map((g) => ({ id: g.id, left: g.quantity - g._count.orders })).filter((g) => g.left > 0);
    const left = free.reduce((sum, g) => sum + g.left, 0);
    if (left === 0) {
      return 0;
    }

    // 상대가 나를 매칭 희망한 행(b)마다 나도 상대를 매칭 희망했고, 내 매칭권이 결제 확인 중·결제 완료·환불이 아닌 것. 상대가 탈퇴·정지했으면 뺀다.
    const intros = await tx.matchIntroduction.findMany({
      where: {
        targetId: memberId,
        response: INTRO_RESPONSE.OK,
        member:   { status: { notIn: [MEMBER_STATUS.WITHDRAWN, MEMBER_STATUS.SUSPENDED] }, introducedTo: { some: { memberId, response: INTRO_RESPONSE.OK } } },
        orders:   { none: { memberId, kind: ORDER_KIND.MATCH, status: { in: [ORDER_STATUS.REPORTED, ...PAID_MATCH_STATUSES] } } },
      },
      orderBy: [{ respondedAt: "asc" }, { id: "asc" }],
      take:    left,
      select:  { id: true, orders: { where: { memberId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.WAITING }, take: 1, select: { id: true } } },
    });

    const now = new Date();
    for (const intro of intros) {
      const grant = free[0];
      const data  = { grantId: grant.id, amount: 0, status: ORDER_STATUS.CONFIRMED, confirmedAt: now };

      if (intro.orders[0]) {
        await tx.paymentOrder.update({ where: { id: intro.orders[0].id }, data });
      } else {
        await tx.paymentOrder.create({ data: { memberId, kind: ORDER_KIND.MATCH, introductionId: intro.id, ...data } });
      }

      grant.left -= 1;
      if (grant.left === 0) {
        free.shift();
      }
    }

    return intros.length;
  });
}

/** 한 회원의 지급 내역(최근 순). 회원 주문 화면과 관리자 회원 상세가 같이 쓴다. */
export async function listGrantsForMember(memberId: number, take = 30): Promise<GrantRow[]> {
  const rows = await prisma.paymentGrant.findMany({
    where:   { memberId },
    include: { plan: { select: { name: true } }, admin: { select: { name: true } } },
    orderBy: { id: "desc" },
    take,
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    kind:      r.kind as OrderKind,
    planName:  r.plan?.name ?? null,
    pickCount: r.pickCount,
    quantity:  r.quantity,
    reason:    r.reason,
    adminName: r.admin?.name ?? null,
    createdAt: r.createdAt,
  }));
}
