import "server-only";
import { TICKET_STATUS, type PurchaseKind, type PayMethod } from "@/features/payment/domain/payment";
import { SALES_KINDS, SALES_METHODS, SALES_MONTHLY_OVER_DAYS, NO_SALES_FILTER, feeOf, rateOn, type FeeRate, type PaymentRow, type PaymentSort, type SalesFilter, type SalesRow, type SalesSeries, type SalesSummary } from "@/features/payment/domain/sales";
import { PHOTO_KIND, WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { prisma } from "@/shared/server/prisma";

/**
 * 매출 집계(조회만 한다). 받은 금액의 원본은 payment_purchases 의 amount·method, 수수료율의 원본은 payment_fee_rates 다. 기간은 한국 시간 기준.
 * 수수료가 지급 날짜마다 다른 비율이라 DB 합계(groupBy) 대신 조건에 맞는 지급을 읽어 메모리에서 합친다(기간은 최대 1년).
 * 탈퇴한 회원의 지급도 그대로 남아 합계에 들어간다(계정 행은 지우지 않는다. 이름은 "탈퇴 회원"으로 보인다).
 */

const KST_OFFSET_MS = 9 * 3_600_000;
const kstDate       = (at: Date): string => new Date(at.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);

/** 수수료율 이력 전체(결제수단별 최신순). */
export async function listFeeRates(): Promise<FeeRate[]> {
  const rows = await prisma.paymentFeeRate.findMany({ orderBy: { startsOn: "desc" } });

  return SALES_METHODS.flatMap((method) => rows
    .filter((r) => r.method === method)
    .map((r) => ({ id: Number(r.id), method, ratePercent: r.ratePercent, startsOn: r.startsOn.toISOString().slice(0, 10) })));
}

/** 수수료율을 넣는다. 같은 결제수단·시작일이 이미 있으면 비율만 바꾼다. */
export async function saveFeeRate(method: PayMethod, ratePercent: number, startsOn: string): Promise<void> {
  const date = new Date(`${startsOn}T00:00:00Z`);

  await prisma.paymentFeeRate.upsert({
    where:  { method_startsOn: { method, startsOn: date } },
    create: { method, ratePercent, startsOn: date },
    update: { ratePercent },
  });
}

/** 수수료율 한 행을 지운다(잘못 넣은 행). 결제수단마다 마지막 한 행은 지우지 않는다(false). */
export async function deleteFeeRate(id: number): Promise<boolean> {
  const row = await prisma.paymentFeeRate.findUnique({ where: { id } });
  if (row === null || (await prisma.paymentFeeRate.count({ where: { method: row.method } })) <= 1) {
    return false;
  }

  await prisma.paymentFeeRate.delete({ where: { id } });

  return true;
}

/** 검색·필터 조건(기간 제외). 합계·차트·표·결제 내역이 같은 조건을 쓴다. 회원 이름·휴대폰은 부분 일치. */
function filterWhere(filter: SalesFilter): Prisma.PaymentPurchaseWhereInput {
  const digits = filter.q.replace(/\D/g, "");
  const member: Prisma.PaymentPurchaseWhereInput = filter.q === "" ? {}
    : filter.type === "phone" ? { member: { phone: { contains: digits === "" ? filter.q : digits } } }
    : { member: { profile: { is: { name: { contains: filter.q } } } } };

  return {
    ...member,
    ...(filter.method === null ? {} : { method: filter.method }),
    ...(filter.kind === null ? {} : { kind: filter.kind }),
    ...(filter.pay === "paid" ? { amount: { gt: 0 } } : filter.pay === "free" ? { amount: 0 } : {}),
  };
}

/** 가로축 키(시작~끝, 매출이 없는 날·달도 채운다)와 표시 이름. 기간이 길면 달별. */
function axis(since: Date, until: Date): { unit: "day" | "month"; keys: string[]; labels: string[] } {
  const last  = kstDate(new Date(until.getTime() - 1));
  const start = kstDate(since);
  const days  = Math.round((new Date(`${last}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000) + 1;
  const unit  = days > SALES_MONTHLY_OVER_DAYS ? "month" : "day";
  const keys: string[] = [];

  if (unit === "day") {
    for (const day = new Date(`${start}T00:00:00Z`); day.toISOString().slice(0, 10) <= last; day.setUTCDate(day.getUTCDate() + 1)) {
      keys.push(day.toISOString().slice(0, 10));
    }
  } else {
    const end = new Date(`${last.slice(0, 7)}-01T00:00:00Z`);
    for (const month = new Date(`${start.slice(0, 7)}-01T00:00:00Z`); month <= end; month.setUTCMonth(month.getUTCMonth() + 1)) {
      keys.push(month.toISOString().slice(0, 7));
    }
  }

  return { unit, keys, labels: keys.map((key) => (unit === "day" ? `${key.slice(5, 7)}.${key.slice(8, 10)}` : key.replace("-", "."))) };
}

/** 기간(since 이상 until 미만)의 매출. filter(검색어·결제수단·상품·유료/무료)는 합계·차트·표·결제 내역 모두에 적용한다. */
export async function getSalesSummary(since: Date, until: Date, filter: SalesFilter = NO_SALES_FILTER): Promise<SalesSummary> {
  const where: Prisma.PaymentPurchaseWhereInput = { createdAt: { gte: since, lt: until }, ...filterWhere(filter) };

  const [rates, grants, recent, refunds] = await Promise.all([
    listFeeRates(),
    prisma.paymentPurchase.findMany({ where, select: { createdAt: true, method: true, kind: true, amount: true } }),
    prisma.paymentPurchase.findMany({
      where,
      include: { member: { select: { profile: { select: { name: true } }, photos: { where: { kind: PHOTO_KIND.FACE }, orderBy: { sortOrder: "asc" }, take: 1, select: { id: true } } } }, admin: { select: { name: true } } },
      orderBy: { id: "desc" },
      take:    100,
    }),
    // 환불은 환불한 날 기준. 같은 검색·필터를 지급(order.purchase)에 걸어, 지급 없이 만든 예전 주문의 환불은 매출처럼 세지 않는다.
    prisma.paymentRefund.findMany({
      where:  { createdAt: { gte: since, lt: until }, ticket: { purchase: { is: filterWhere(filter) } } },
      select: { amount: true, ticket: { select: { purchase: { select: { method: true, kind: true } } } } },
    }),
  ]);

  const today   = kstDate(new Date());
  const { unit, keys, labels } = axis(since, until);
  const series: SalesSeries = {
    labels,
    unit,
    data: Object.fromEntries(SALES_METHODS.map((m) => [m, keys.map(() => 0)])),
    net:  Object.fromEntries(SALES_METHODS.map((m) => [m, keys.map(() => 0)])),
  };
  const byMethod = SALES_METHODS.map((method) => ({ method, count: 0, free: 0, amount: 0, refund: 0, fee: 0, rate: rateOn(rates, method, today) }));
  const byKind   = SALES_KINDS.map((kind) => ({ kind: kind as PurchaseKind, count: 0, amount: 0, refund: 0, fee: 0 }));

  for (const r of refunds) {
    const grant = r.ticket.purchase;
    if (grant === null) {
      continue;
    }
    const m = byMethod.find((row) => row.method === grant.method);
    const k = byKind.find((row) => row.kind === grant.kind);
    if (m !== undefined) {
      m.refund += r.amount;
    }
    if (k !== undefined) {
      k.refund += r.amount;
    }
  }

  for (const g of grants) {
    const m = byMethod.find((r) => r.method === g.method);
    if (m === undefined) {
      continue;
    }

    if (g.amount === 0) {
      m.free += 1;
      continue;
    }

    const date  = kstDate(g.createdAt);
    const fee   = feeOf(g.amount, rateOn(rates, g.method, date));
    const index = keys.indexOf(unit === "day" ? date : date.slice(0, 7));
    const k     = byKind.find((r) => r.kind === g.kind);

    m.count  += 1;
    m.amount += g.amount;
    m.fee    += fee;
    if (k !== undefined) {
      k.count  += 1;
      k.amount += g.amount;
      k.fee    += fee;
    }
    if (index >= 0) {
      series.data[g.method][index] += g.amount;
      series.net[g.method][index]  += g.amount - fee;
    }
  }

  const total  = byMethod.reduce((sum, r) => sum + r.amount, 0);
  const fee    = byMethod.reduce((sum, r) => sum + r.fee, 0);
  const refund = byMethod.reduce((sum, r) => sum + r.refund, 0);

  return {
    total,
    refund,
    refundCount: refunds.length,
    fee,
    net:       total - refund - fee,
    paidCount: byMethod.reduce((sum, r) => sum + r.count, 0),
    freeCount: byMethod.reduce((sum, r) => sum + r.free, 0),
    byMethod,
    byKind,
    rates,
    series,
    recent: recent.map((r): SalesRow => {
      const rate = rateOn(rates, r.method, kstDate(r.createdAt));

      return {
        id:          Number(r.id),
        memberId:    Number(r.memberId),
        memberName:  r.member.profile?.name ?? WITHDRAWN_NAME,
        photoId:     r.member.profile === null ? null : (r.member.photos[0] ? Number(r.member.photos[0].id) : null),
        kind:        r.kind as PurchaseKind,
        quantity:    r.quantity,
        method:      r.method as PayMethod,
        amount:      r.amount,
        fee:         feeOf(r.amount, rate),
        ratePercent: rate,
        reason:      r.reason,
        adminName:   r.admin?.name ?? null,
        createdAt:   r.createdAt,
      };
    }),
  };
}

const PAYMENT_ORDER: Record<PaymentSort, Prisma.PaymentPurchaseOrderByWithRelationInput[]> = {
  newest: [{ id: "desc" }],
  oldest: [{ id: "asc" }],
  amount: [{ amount: "desc" }, { id: "desc" }],
};

/** 결제 한 건을 화면 한 줄(PaymentRow)로 바꿀 때 읽는 관계. 결제 관리·탈퇴 회원 화면이 같이 쓴다. */
const PAYMENT_INCLUDE = {
  member:  { select: { phone: true, profile: { select: { name: true } } } },
  admin:   { select: { name: true } },
  tickets: { select: { status: true, plan: { select: { name: true } }, refund: { select: { amount: true } } } },
} satisfies Prisma.PaymentPurchaseInclude;

type PaymentWithRelations = Prisma.PaymentPurchaseGetPayload<{ include: typeof PAYMENT_INCLUDE }>;

/** 소개권 이름·사용 장수·환불은 연결된 이용권과 환불 기록에서 계산한다(결제 행에 복사하지 않는다). */
function toPaymentRow(r: PaymentWithRelations): PaymentRow {
  return {
    id:           Number(r.id),
    memberId:     Number(r.memberId),
    memberName:   r.member.profile?.name ?? WITHDRAWN_NAME,
    memberPhone:  r.member.profile ? r.member.phone : "", // 탈퇴 회원은 번호가 w+id 로 바뀌어 보여 주지 않는다(원래 번호는 탈퇴 회원 메뉴에 분리 보관)
    kind:         r.kind as PurchaseKind,
    planName:     r.tickets.find((t) => t.plan !== null)?.plan?.name ?? null,
    quantity:     r.quantity,
    amount:       r.amount,
    method:       r.method as PayMethod,
    reason:       r.reason,
    adminName:    r.admin?.name ?? null,
    used:         r.tickets.length,
    refunded:     r.tickets.filter((t) => t.status === TICKET_STATUS.REFUNDED).length,
    refundAmount: r.tickets.reduce((sum, t) => sum + (t.refund?.amount ?? 0), 0),
    createdAt:    r.createdAt,
  };
}

/**
 * 결제 관리 목록. 결제 한 건 = payment_purchases 한 행이라, 매출과 같은 표·같은 검색 조건(filterWhere)을 쓴다. 기간 제한은 없다.
 */
export async function listPayments(query: { filter: SalesFilter; sort: PaymentSort; page: number; size: number }): Promise<Paged<PaymentRow>> {
  const where = filterWhere(query.filter);
  const total = await prisma.paymentPurchase.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentPurchase.findMany({
    where,
    include: PAYMENT_INCLUDE,
    orderBy: PAYMENT_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return { items: rows.map(toPaymentRow), total, page, size: query.size };
}

/** 여러 회원의 결제(최신순)를 한 번에 읽어 회원별로 묶는다. 탈퇴 회원 목록의 결제 내역 창이 쓴다. */
export async function listPaymentsForMembers(memberIds: number[]): Promise<Map<number, PaymentRow[]>> {
  const rows = memberIds.length === 0 ? [] : await prisma.paymentPurchase.findMany({ where: { memberId: { in: memberIds } }, include: PAYMENT_INCLUDE, orderBy: { id: "desc" } });
  const map  = new Map<number, PaymentRow[]>();

  for (const row of rows.map(toPaymentRow)) {
    map.set(row.memberId, [...(map.get(row.memberId) ?? []), row]);
  }

  return map;
}
