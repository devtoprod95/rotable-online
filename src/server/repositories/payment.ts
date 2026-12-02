import "server-only";
import { ORDER_KIND, ORDER_STATUS, INTRO_RESPONSE, type OrderKind, type OrderStatus } from "@/domain/payment";
import type { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/lib/pagination";
import { prisma } from "@/server/prisma";

/**
 * 이용권·결제 저장소(Prisma). 테이블명(ticket_*, payment_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 회원이 받을 수 있는 소개 수(잔여)는 저장하지 않고 getQuota 가 계산한다: 입금 확인된 이용권 주문의 소개 수 합계 - 소개받은 건수.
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
  prefPickPrice:    number; // 선호 조건 1개 추가 가격(원)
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
  pickCount:      number;        // 선호 조건 추가 주문의 추가 개수
  planName:       string | null; // 이용권 주문의 이용권 이름
  counterpart:    string | null; // 매칭권 주문의 상대 이름(운영진이 카톡방을 열 때 필요)
  introductionId: number | null;
  createdAt:      Date;
  reportedAt:     Date | null;
  confirmedAt:    Date | null;
}

const ORDER_INCLUDE = {
  member:       { select: { phone: true, profile: { select: { name: true } } } },
  plan:         { select: { name: true } },
  introduction: { select: { member: { select: { profile: { select: { name: true } } } } } },
} satisfies Prisma.PaymentOrderInclude;

type OrderWithRelations = Prisma.PaymentOrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function toOrderRow(row: OrderWithRelations): OrderRow {
  return {
    id:             Number(row.id),
    memberId:       Number(row.memberId),
    memberName:     row.member.profile?.name ?? "",
    memberPhone:    row.member.phone,
    kind:           row.kind as OrderKind,
    status:         row.status as OrderStatus,
    amount:         row.amount,
    profileCount:   row.profileCount,
    pickCount:      row.pickCount,
    planName:       row.plan?.name ?? null,
    counterpart:    row.introduction?.member.profile?.name ?? null,
    introductionId: row.introductionId === null ? null : Number(row.introductionId),
    createdAt:      row.createdAt,
    reportedAt:     row.reportedAt,
    confirmedAt:    row.confirmedAt,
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

  return { matchTicketPrice: row.matchTicketPrice, bankName: row.bankName, bankAccount: row.bankAccount, bankHolder: row.bankHolder, prefPickPrice: row.prefPickPrice };
}

/** 결제 설정과 이용권 가격을 한 번에 저장한다. */
export async function updatePaymentSettings(settings: PaymentSettings, planPrices: { id: number; price: number }[]): Promise<void> {
  await prisma.$transaction([
    prisma.paymentSetting.upsert({ where: { id: 1 }, update: settings, create: { id: 1, ...settings } }),
    ...planPrices.map((p) => prisma.ticketPlan.update({ where: { id: p.id }, data: { price: p.price } })),
  ]);
}

export interface Quota {
  granted:   number; // 입금 확인된 이용권으로 받을 수 있는 소개 수 합계
  used:      number; // 지금까지 소개받은 수
  remaining: number;
}

export async function getQuota(memberId: number): Promise<Quota> {
  const [sum, used] = await Promise.all([
    prisma.paymentOrder.aggregate({
      where: { memberId, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED },
      _sum:  { profileCount: true },
    }),
    prisma.matchIntroduction.count({ where: { memberId } }),
  ]);
  const granted = sum._sum.profileCount ?? 0;

  return { granted, used, remaining: Math.max(0, granted - used) };
}

/** 지금 이용권 등급: 입금 확인된 가장 최근 이용권 주문의 이용권 이름. 없으면 null. */
export async function getCurrentPlanName(memberId: number): Promise<string | null> {
  const row = await prisma.paymentOrder.findFirst({
    where:   { memberId, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED },
    orderBy: { confirmedAt: "desc" },
    select:  { plan: { select: { name: true } } },
  });

  return row?.plan?.name ?? null;
}

export interface PickPurchase {
  confirmed: number; // 입금 확인된 추가 개수 합계(고를 수 있는 개수에 더해진다)
  open:      number; // 아직 확인 전(입금 대기·입금 확인 중)인 추가 개수 합계
}

/** 선호 조건 추가 구매 현황. 고를 수 있는 개수 = 기본 개수 + confirmed (최대 개수 이하). */
export async function getPickPurchase(memberId: number): Promise<PickPurchase> {
  const sum = (statuses: OrderStatus[]) => prisma.paymentOrder.aggregate({
    where: { memberId, kind: ORDER_KIND.PICK, status: { in: statuses } },
    _sum:  { pickCount: true },
  });
  const [confirmed, open] = await Promise.all([sum([ORDER_STATUS.CONFIRMED]), sum([ORDER_STATUS.WAITING, ORDER_STATUS.REPORTED])]);

  return { confirmed: confirmed._sum.pickCount ?? 0, open: open._sum.pickCount ?? 0 };
}

/** 선호 조건 추가 주문을 만든다. 금액은 이 시점의 개당 가격 × 개수. */
export async function createPickOrder(memberId: number, count: number, amount: number): Promise<number> {
  const row = await prisma.paymentOrder.create({ data: { memberId, kind: ORDER_KIND.PICK, pickCount: count, amount }, select: { id: true } });

  return Number(row.id);
}

/** 이용권 주문을 만든다. 금액·소개 수는 이 시점 값을 남긴다. */
export async function createPlanOrder(memberId: number, plan: PlanRow): Promise<number> {
  const row = await prisma.paymentOrder.create({
    data:   { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, profileCount: plan.profileCount, amount: plan.price },
    select: { id: true },
  });

  return Number(row.id);
}

/**
 * 매칭권 주문을 만든다. introductionId 는 "나를 먼저 선택한 분"의 소개 행(상대가 나를 OK 한 행)이어야 한다.
 * 이미 취소되지 않은 주문이 있으면 그 주문 id 를 돌려준다. 내가 살 수 없는 소개면 "invalid".
 */
export async function createMatchOrder(memberId: number, introductionId: number, amount: number): Promise<number | "invalid"> {
  const intro = await prisma.matchIntroduction.findFirst({ where: { id: introductionId, targetId: memberId, response: INTRO_RESPONSE.OK }, select: { id: true } });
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
    data:  { status: ORDER_STATUS.CANCELLED },
  });

  return count > 0;
}

export async function listOrdersForAdmin(query: { status: OrderStatus | null; page: number; size: number }): Promise<Paged<OrderRow>> {
  const where: Prisma.PaymentOrderWhereInput = query.status === null ? {} : { status: query.status };
  const total = await prisma.paymentOrder.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentOrder.findMany({
    where,
    include: ORDER_INCLUDE,
    orderBy: { id: "desc" },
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

/** 운영진이 주문을 취소한다. 결제 완료된 주문은 취소하지 않는다. */
export async function cancelOrder(orderId: number): Promise<boolean> {
  const { count } = await prisma.paymentOrder.updateMany({
    where: { id: orderId, status: { in: [ORDER_STATUS.WAITING, ORDER_STATUS.REPORTED] } },
    data:  { status: ORDER_STATUS.CANCELLED },
  });

  return count > 0;
}

export async function findOrderById(orderId: number): Promise<OrderRow | null> {
  const row = await prisma.paymentOrder.findUnique({ where: { id: orderId }, include: ORDER_INCLUDE });

  return row ? toOrderRow(row) : null;
}
