import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { MEMBER_STATUS, WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { MATCH_TICKET_DEADLINE_DAYS, PAID_MATCH_STATUSES, type MatchTicketReturnReason } from "@/features/payment/domain/match-ticket";
import { ORDER_KIND, ORDER_STATUS, INTRO_RESPONSE, INTRO_SOURCE, type IntroReturn, type OrderKind, type OrderStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { getSchema, prisma } from "@/shared/server/prisma";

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
  fripUrl:          string;  // 프립 구매 링크. 빈 문자열이면 프립 구매 버튼을 보여 주지 않는다(프립의 가격·옵션은 프립 사이트가 원본)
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
  confirmedAt:    Date | null;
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
    memberPhone:    row.member.profile ? row.member.phone : "", // 탈퇴 회원은 번호가 w+id 로 바뀌어 보여 주지 않는다(원래 번호는 탈퇴 회원 메뉴에 분리 보관)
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
    confirmedAt:    row.confirmedAt,
  };
}

/** 결제 설정·이용권 목록 캐시 태그. 결제 설정 저장 API 가 revalidateTag 로 지운다(이용권 가격도 같이 저장된다). */
export const PAYMENT_SETTINGS_TAG = "payment-settings";

/** 이용권 목록. 관리자만 바꾸는 값이라 서버 메모리에 캐시한다(저장하면 바로 지움, DB 를 직접 고치면 최대 1시간 뒤 반영). */
export async function listPlans(): Promise<PlanRow[]> {
  "use cache";
  cacheTag(PAYMENT_SETTINGS_TAG);
  cacheLife("hours");

  const rows = await prisma.ticketPlan.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });

  return rows.map((r) => ({ id: Number(r.id), name: r.name, profileCount: r.profileCount, price: r.price }));
}

export async function findPlan(id: number): Promise<PlanRow | null> {
  const row = await prisma.ticketPlan.findUnique({ where: { id } });

  return row ? { id: Number(row.id), name: row.name, profileCount: row.profileCount, price: row.price } : null;
}

/** 결제 설정(한 행). 행이 없으면 DB 기본값으로 만든다. listPlans 와 같은 태그로 캐시한다. */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  "use cache";
  cacheTag(PAYMENT_SETTINGS_TAG);
  cacheLife("hours");

  const row = await prisma.paymentSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  return { matchTicketPrice: row.matchTicketPrice, bankName: row.bankName, bankAccount: row.bankAccount, bankHolder: row.bankHolder, prefPickPrice: row.prefPickPrice, fripUrl: row.fripUrl };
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
 * 받을 수 있는 수 = 결제 완료된 이용권 주문의 profile_count 합(운영진 지급 이용권도 같은 주문), 남은 수 = 받을 수 있는 수 - 소개받은 건수(반환된 소개 제외).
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
    db.matchIntroduction.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, source: INTRO_SOURCE.ADMIN, returnedAt: null }, _count: { _all: true }, _max: { createdAt: true } }),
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
    prisma.matchIntroduction.count({ where: { memberId, source: INTRO_SOURCE.ADMIN, returnedAt: null } }), // 반환된 소개는 소개 수를 쓰지 않는다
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

export async function listOrdersForMember(memberId: number, take = 200): Promise<OrderRow[]> {
  const rows = await prisma.paymentOrder.findMany({ where: { memberId }, include: ORDER_INCLUDE, orderBy: { id: "desc" }, take });

  return rows.map(toOrderRow);
}

/** 여러 회원의 주문을 한 번에 읽어 회원별로 묶는다(최신순). 탈퇴 회원 목록의 주문 상세 모달용. */
export async function listOrdersForMembers(memberIds: number[]): Promise<Map<number, OrderRow[]>> {
  const rows = await prisma.paymentOrder.findMany({ where: { memberId: { in: memberIds } }, include: ORDER_INCLUDE, orderBy: { id: "desc" } });
  const map  = new Map<number, OrderRow[]>();

  for (const order of rows.map(toOrderRow)) {
    map.set(order.memberId, [...(map.get(order.memberId) ?? []), order]);
  }

  return map;
}

/** 주문 목록 정렬 (기본 newest). amount 는 금액이 큰 순. */
export type OrderSort = "newest" | "oldest" | "amount";

const ORDER_ORDER: Record<OrderSort, Prisma.PaymentOrderOrderByWithRelationInput[]> = {
  newest: [{ id: "desc" }],
  oldest: [{ id: "asc" }],
  amount: [{ amount: "desc" }, { id: "desc" }],
};

/** 주문 검색 기준. 회원 이름·휴대폰 번호(숫자만, 부분 일치)·매칭권 상대 이름·주문 번호(#12 또는 12). 탈퇴 회원은 프로필이 없어 이름으로는 찾을 수 없다. */
export type OrderSearchType = "name" | "phone" | "counterpart" | "order";

function orderSearchWhere(type: OrderSearchType, q: string): Prisma.PaymentOrderWhereInput {
  if (q === "") {
    return {};
  }

  if (type === "name") {
    return { member: { profile: { is: { name: { contains: q } } } } };
  }

  if (type === "phone") {
    const digits = q.replace(/\D/g, "");

    return { member: { phone: { contains: digits === "" ? q : digits } } };
  }

  if (type === "counterpart") {
    return { introduction: { member: { profile: { is: { name: { contains: q } } } } } };
  }

  const id = Number(q.replace(/^#/, ""));

  return Number.isInteger(id) && id > 0 ? { id } : { id: -1 }; // 숫자가 아니면 아무것도 찾지 않는다
}

export async function listOrdersForAdmin(query: { status: OrderStatus | null; kind: OrderKind | null; searchType: OrderSearchType; q: string; sort: OrderSort; page: number; size: number }): Promise<Paged<OrderRow>> {
  const where: Prisma.PaymentOrderWhereInput = {
    ...(query.status === null ? {} : { status: query.status }),
    ...(query.kind === null ? {} : { kind: query.kind }),
    ...orderSearchWhere(query.searchType, query.q),
  };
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

// ───────────── 매칭권 환불 ─────────────

/**
 * 환불 대상 후보: 결제가 확인된 매칭권 중 운영진이 직접 처리할 것. confirmedAt 이 오래된 순.
 * 상대가 사지 않아 끝난 보유분 매칭권은 환불이 아니라 자동으로 되돌려주므로(findReturnedMatchTickets) 여기 없다. 연결된 매칭은 서비스가 제공된 것이라 환불 대상이 아니다(REFUND_POLICY).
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
    data:   { memberId, kind: ORDER_KIND.PLAN, reason, adminId },
    select: { id: true },
  });

  await tx.paymentOrder.create({
    data: { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, grantId: grant.id, profileCount: plan.profileCount, pickCount, amount: 0, status: ORDER_STATUS.CONFIRMED, confirmedAt: new Date() },
  });
}

/**
 * 승인 완료·심사 대기 회원들에게 지급한다(그 밖의 회원은 건너뛴다. 심사 대기 회원은 승인된 뒤에 쓴다). 지급한 수와 건너뛴 수를 돌려준다. 이용권이 없으면 "no_plan".
 * 매칭권은 지급 뒤 바로 보유분을 써서, 이미 서로 매칭 희망인데 매칭권이 없어 묶여 있던 회원을 풀어 준다.
 */
/** 지급 결과. planMembers: 이용권을 받은 회원, applied: 지급한 매칭권이 바로 쓰인 매칭(알림용). */
export interface GrantResult {
  granted:     number;
  skipped:     number;
  planMembers: number[];
  applied:     AppliedTicket[];
}

export async function grantToMembers(memberIds: number[], input: GrantInput, reason: string, adminId: number): Promise<GrantResult | "no_plan"> {
  const plan = input.kind === ORDER_KIND.PLAN ? await findPlan(input.planId) : null;
  if (input.kind === ORDER_KIND.PLAN && plan === null) {
    return "no_plan";
  }

  const active = (await prisma.memberAccount.findMany({ where: { id: { in: memberIds }, status: { in: [MEMBER_STATUS.ACTIVE, MEMBER_STATUS.PENDING] } }, select: { id: true } })).map((m) => Number(m.id));

  await prisma.$transaction(async (tx) => {
    for (const memberId of active) {
      if (input.kind === ORDER_KIND.PLAN) {
        await createPlanGrant(tx, memberId, plan!, input.pickCount, reason, adminId);
      } else {
        await tx.paymentGrant.create({ data: { memberId, kind: ORDER_KIND.MATCH, quantity: input.quantity, reason, adminId } });
      }
    }
  });

  const applied: AppliedTicket[] = [];
  if (input.kind === ORDER_KIND.MATCH) {
    for (const memberId of active) {
      applied.push(...(await applyHeldTickets(memberId)));
    }
  }

  return { granted: active.length, skipped: memberIds.length - active.length, planMembers: input.kind === ORDER_KIND.PLAN ? active : [], applied };
}

export interface MatchTicketBalance {
  granted:   number; // 운영진이 지급한 매칭권 합계
  used:      number; // 그중 서로 매칭 희망에 쓴 수(결제 완료 상태인 보유분 주문)
  remaining: number;
}

/**
 * 돌려받은 매칭권: 내가 보유분으로 산(결제 완료) 매칭권 중, 상대가 매칭권을 사지 않은 채 연결이 끝난 것.
 * 끝난 경우 = 상대가 정지·탈퇴함, 또는 서로 매칭 희망이 된 뒤 MATCH_TICKET_DEADLINE_DAYS 일이 지남. 규칙의 원본은 match-ticket.ts 의 설명.
 * 저장하지 않고 계산한다. 그래서 상대가 기한 안에 사면 다시 연결된 것으로 보고, 보유 매칭권 계산(getMatchTicketBalance·applyHeldTickets)이 이 주문을 "쓴 것"에서 뺀다.
 * memberIds 가 null 이면 전체에서 찾는다.
 */
export interface ReturnedMatchTicket {
  orderId:    number;
  memberId:   number;
  grantId:    number;
  partnerId:  number;
  reason:     MatchTicketReturnReason;
  returnedAt: Date;
}

export async function findReturnedMatchTickets(memberIds: number[] | null): Promise<ReturnedMatchTicket[]> {
  if (memberIds !== null && memberIds.length === 0) {
    return [];
  }

  // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
  // b = 상대가 나를 매칭 희망한 행(내 매칭권 주문이 가리킴), a = 내가 상대를 매칭 희망한 행(상대의 매칭권 주문이 가리킴).
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND o.member_id = ANY(${memberIds}::bigint[])`;
  const rows   = await prisma.$queryRaw<{ order_id: bigint; member_id: bigint; grant_id: bigint; partner_id: bigint; partner_status: string; deadline: Date; closed_at: Date | null }[]>`
    SELECT o.id AS order_id, o.member_id, o.grant_id, b.member_id AS partner_id, t.status AS partner_status,
           GREATEST(a.responded_at, b.responded_at) + make_interval(days => ${MATCH_TICKET_DEADLINE_DAYS}) AS deadline,
           COALESCE(t.withdrawn_at, t.suspended_at) AS closed_at
      FROM ${schema}.payment_orders o
      JOIN ${schema}.match_introductions b ON b.id = o.introduction_id
      JOIN ${schema}.match_introductions a ON a.member_id = b.target_id AND a.target_id = b.member_id AND a.response = ${INTRO_RESPONSE.OK}
      JOIN ${schema}.member_accounts t     ON t.id = b.member_id
     WHERE o.kind = ${ORDER_KIND.MATCH}
       AND o.status = ${ORDER_STATUS.CONFIRMED}
       AND o.grant_id IS NOT NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.payment_orders p
          WHERE p.member_id = b.member_id AND p.kind = ${ORDER_KIND.MATCH} AND p.introduction_id = a.id AND p.status IN (${Prisma.join([...PAID_MATCH_STATUSES])})
       )
       AND (t.status IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED}) OR GREATEST(a.responded_at, b.responded_at) + make_interval(days => ${MATCH_TICKET_DEADLINE_DAYS}) <= now())
  `;

  return rows.map((r) => {
    const closed = r.partner_status === MEMBER_STATUS.WITHDRAWN || r.partner_status === MEMBER_STATUS.SUSPENDED;
    const at     = closed && r.closed_at !== null && r.closed_at < r.deadline ? r.closed_at : r.deadline;

    return {
      orderId:    Number(r.order_id),
      memberId:   Number(r.member_id),
      grantId:    Number(r.grant_id),
      partnerId:  Number(r.partner_id),
      reason:     closed && at !== r.deadline ? (r.partner_status === MEMBER_STATUS.WITHDRAWN ? "withdrawn" : "suspended") : "unpaid",
      returnedAt: at,
    };
  });
}

/** 보유 매칭권. 저장하지 않고 계산한다: 지급 합계 - 쓴 수. 쓴 수 = 보유분으로 처리된 결제 완료 매칭권 주문 - 돌려받은 매칭권(findReturnedMatchTickets). 환불해도 한 장이 돌아온다. */
export async function getMatchTicketBalance(memberId: number): Promise<MatchTicketBalance> {
  const [sum, paid, returned] = await Promise.all([
    prisma.paymentGrant.aggregate({ where: { memberId, kind: ORDER_KIND.MATCH }, _sum: { quantity: true } }),
    prisma.paymentOrder.count({ where: { memberId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED, grantId: { not: null } } }),
    findReturnedMatchTickets([memberId]),
  ]);
  const granted = sum._sum.quantity ?? 0;
  const used    = paid - returned.length;

  return { granted, used, remaining: Math.max(0, granted - used) };
}

/**
 * 보유 매칭권을 쓴다. 서로 매칭 희망인데 내 매칭권 결제가 없는 소개(오래된 순)마다 보유분 한 장으로 0원·결제 완료 주문을 만든다.
 * 쓴 매칭(상대)을 돌려준다.
 * 서로 매칭 희망이 된 직후와 매칭권을 지급한 직후에 부른다. 여러 번 불러도 같은 소개에 두 번 쓰지 않는다.
 */
/** 보유 매칭권이 쓰인 서로 매칭 희망 한 건(memberId 의 매칭권이 partnerId 와의 매칭에 쓰였다). 알림을 고를 때 쓴다(notifyAppliedTickets). */
export interface AppliedTicket {
  memberId:  number;
  partnerId: number;
}

export async function applyHeldTickets(memberId: number): Promise<AppliedTicket[]> {
  return prisma.$transaction(async (tx) => {
    const member = await tx.memberAccount.findUnique({ where: { id: memberId }, select: { status: true } });
    if (member?.status !== MEMBER_STATUS.ACTIVE) {
      return [];
    }

    const grants = await tx.paymentGrant.findMany({
      where:   { memberId, kind: ORDER_KIND.MATCH },
      orderBy: { id: "asc" },
      select:  { id: true, quantity: true, _count: { select: { orders: { where: { status: ORDER_STATUS.CONFIRMED } } } } },
    });
    // 돌려받은 매칭권(상대가 사지 않아 끝난 연결)은 그 지급분에 다시 남은 것으로 센다.
    const back = new Map<number, number>();
    (await findReturnedMatchTickets([memberId])).forEach((r) => back.set(r.grantId, (back.get(r.grantId) ?? 0) + 1));
    const free = grants.map((g) => ({ id: g.id, left: g.quantity - g._count.orders + (back.get(Number(g.id)) ?? 0) })).filter((g) => g.left > 0);
    const left = free.reduce((sum, g) => sum + g.left, 0);
    if (left === 0) {
      return [];
    }

    // 상대가 나를 매칭 희망한 행(b)마다 나도 상대를 매칭 희망했고, 내 매칭권이 결제 완료·환불이 아닌 것. 상대가 탈퇴·정지했으면 뺀다.
    const intros = await tx.matchIntroduction.findMany({
      where: {
        targetId:   memberId,
        response:   INTRO_RESPONSE.OK,
        returnedAt: null,
        member:     { status: { notIn: [MEMBER_STATUS.WITHDRAWN, MEMBER_STATUS.SUSPENDED] }, introducedTo: { some: { memberId, response: INTRO_RESPONSE.OK, returnedAt: null } } },
        orders:     { none: { memberId, kind: ORDER_KIND.MATCH, status: { in: [...PAID_MATCH_STATUSES] } } },
      },
      orderBy: [{ respondedAt: "asc" }, { id: "asc" }],
      take:    left,
      select:  { id: true, memberId: true },
    });

    const now = new Date();
    for (const intro of intros) {
      const grant = free[0];

      await tx.paymentOrder.create({ data: { memberId, kind: ORDER_KIND.MATCH, introductionId: intro.id, grantId: grant.id, amount: 0, status: ORDER_STATUS.CONFIRMED, confirmedAt: now } });

      grant.left -= 1;
      if (grant.left === 0) {
        free.shift();
      }
    }

    return intros.map((intro) => ({ memberId, partnerId: Number(intro.memberId) }));
  });
}

/** 한 회원의 지급 내역(최근 순). 회원 주문 화면과 관리자 회원 상세가 같이 쓴다. */
export async function listGrantsForMember(memberId: number, take = 30): Promise<GrantRow[]> {
  const rows = await prisma.paymentGrant.findMany({
    where:   { memberId },
    include: { admin: { select: { name: true } }, orders: { take: 1, select: { pickCount: true, plan: { select: { name: true } } } } }, // 이용권 지급의 내용은 연결된 주문이 원본이다
    orderBy: { id: "desc" },
    take,
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    kind:      r.kind as OrderKind,
    planName:  r.orders[0]?.plan?.name ?? null,
    pickCount: r.orders[0]?.pickCount ?? 0,
    quantity:  r.quantity,
    reason:    r.reason,
    adminName: r.admin?.name ?? null,
    createdAt: r.createdAt,
  }));
}

export interface ReturnedIntroRow {
  id:         number;
  reason:     IntroReturn;
  returnedAt: Date;
}

/** 돌려받은 소개(운영진 소개 중 반환된 것, 최근 순). 회원 주문 내역에 "소개 1회 돌려받음"으로 보인다. 원본은 match_introductions.returned_at·returned_reason. */
export async function listReturnedIntroductions(memberId: number, take = 200): Promise<ReturnedIntroRow[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId, source: INTRO_SOURCE.ADMIN, returnedAt: { not: null } },
    orderBy: { returnedAt: "desc" },
    take,
    select:  { id: true, returnedAt: true, returnedReason: true },
  });

  return rows.map((r) => ({ id: Number(r.id), reason: r.returnedReason as IntroReturn, returnedAt: r.returnedAt! }));
}

/** partnerId 와의 서로 매칭 희망에서 memberId 의 매칭권이 확인됐는가(결제 완료). memberId 의 주문은 partnerId→memberId 소개 행을 가리킨다. */
export async function isMatchPaid(memberId: number, partnerId: number): Promise<boolean> {
  const count = await prisma.paymentOrder.count({
    where: { memberId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED, introduction: { memberId: partnerId, targetId: memberId } },
  });

  return count > 0;
}

/** 보유 매칭권이 1장 이상인 회원(getMatchTicketBalance 와 같은 계산을 전체 회원에 대해 한 번에). 회원 목록의 "보유 매칭권" 필터가 쓴다. */
export async function findMemberIdsWithMatchTickets(): Promise<Set<number>> {
  const [granted, used] = await Promise.all([
    prisma.paymentGrant.groupBy({ by: ["memberId"], where: { kind: ORDER_KIND.MATCH }, _sum: { quantity: true } }),
    prisma.paymentOrder.groupBy({ by: ["memberId"], where: { kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED, grantId: { not: null } }, _count: { _all: true } }),
  ]);
  const usedBy = new Map(used.map((r) => [Number(r.memberId), r._count._all]));

  return new Set(granted.filter((g) => (g._sum.quantity ?? 0) - (usedBy.get(Number(g.memberId)) ?? 0) > 0).map((g) => Number(g.memberId)));
}

/** 여러 회원의 보유 매칭권 수(getMatchTicketBalance 의 remaining 과 같은 계산). 회원 목록 한 쪽에 쓴다. */
export async function getMatchTicketBalances(memberIds: number[]): Promise<Map<number, number>> {
  if (memberIds.length === 0) {
    return new Map();
  }

  const [granted, used, returned] = await Promise.all([
    prisma.paymentGrant.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: ORDER_KIND.MATCH }, _sum: { quantity: true } }),
    prisma.paymentOrder.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED, grantId: { not: null } }, _count: { _all: true } }),
    findReturnedMatchTickets(memberIds),
  ]);
  const backBy = new Map<number, number>();
  returned.forEach((r) => backBy.set(r.memberId, (backBy.get(r.memberId) ?? 0) + 1));
  const usedBy = new Map(used.map((r) => [Number(r.memberId), r._count._all - (backBy.get(Number(r.memberId)) ?? 0)]));

  return new Map(granted.map((g) => [Number(g.memberId), Math.max(0, (g._sum.quantity ?? 0) - (usedBy.get(Number(g.memberId)) ?? 0))]));
}
