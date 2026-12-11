import "server-only";
import { type GrantKind, type PayMethod } from "@/features/payment/domain/payment";
import { SALES_KINDS, SALES_METHODS, SALES_MONTHLY_OVER_DAYS, NO_SALES_FILTER, type SalesFilter, type SalesRow, type SalesSeries, type SalesSummary } from "@/features/payment/domain/sales";
import { PHOTO_KIND, WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";

/** 매출 집계(조회만 한다). 원본은 payment_grants 의 amount·method 한 곳이다. 기간은 한국 시간 기준. */

const KST_OFFSET_MS = 9 * 3_600_000;
const kstDate       = (at: Date): string => new Date(at.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);

/** 검색·필터 조건(기간 제외). 합계·차트·표·결제 내역이 같은 조건을 쓴다. 회원 이름·휴대폰은 부분 일치. */
function filterWhere(filter: SalesFilter): Prisma.PaymentGrantWhereInput {
  const digits = filter.q.replace(/\D/g, "");
  const member: Prisma.PaymentGrantWhereInput = filter.q === "" ? {}
    : filter.type === "phone" ? { member: { phone: { contains: digits === "" ? filter.q : digits } } }
    : { member: { profile: { is: { name: { contains: filter.q } } } } };

  return {
    ...member,
    ...(filter.method === null ? {} : { method: filter.method }),
    ...(filter.kind === null ? {} : { kind: filter.kind }),
    ...(filter.pay === "paid" ? { amount: { gt: 0 } } : filter.pay === "free" ? { amount: 0 } : {}),
  };
}

/** since 이상 until 미만(한국 시간 날짜 경계)의 날짜별(길면 달별) 매출. 조건(where)에 맞는 지급만 합친다. */
async function buildSeries(since: Date, until: Date, where: Prisma.PaymentGrantWhereInput): Promise<SalesSeries> {
  const from   = since;
  const today  = kstDate(new Date(until.getTime() - 1)); // 마지막 날
  const start  = kstDate(since);
  const days  = Math.round((new Date(`${today}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime()) / 86_400_000) + 1;
  const unit  = days > SALES_MONTHLY_OVER_DAYS ? "month" : "day";

  // 검색 조건(회원 이름 등)을 SQL 로 옮겨 적지 않으려고 조건에 맞는 유료 지급을 읽어 메모리에서 묶는다(기간은 최대 1년).
  const grants = await prisma.paymentGrant.findMany({ where: { ...where, createdAt: { gte: from, lt: until }, amount: { gt: 0 } }, select: { createdAt: true, method: true, amount: true } });
  const rows   = grants.map((g) => ({ bucket: unit === "day" ? kstDate(g.createdAt) : kstDate(g.createdAt).slice(0, 7), method: g.method, amount: g.amount }));

  // 가로축: 시작~오늘. 매출이 없는 날(달)도 0으로 채운다.
  const keys: string[] = [];
  if (unit === "day") {
    for (const day = new Date(`${start}T00:00:00Z`); day.toISOString().slice(0, 10) <= today; day.setUTCDate(day.getUTCDate() + 1)) {
      keys.push(day.toISOString().slice(0, 10));
    }
  } else {
    const end = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    for (const month = new Date(`${start.slice(0, 7)}-01T00:00:00Z`); month <= end; month.setUTCMonth(month.getUTCMonth() + 1)) {
      keys.push(month.toISOString().slice(0, 7));
    }
  }

  const data: Record<string, number[]> = Object.fromEntries(SALES_METHODS.map((m) => [m, keys.map(() => 0)]));
  for (const row of rows) {
    const index = keys.indexOf(row.bucket);
    if (index >= 0 && data[row.method] !== undefined) {
      data[row.method][index] += row.amount;
    }
  }

  // 표시용 이름: 날짜는 "12.11", 달은 "2026.12"
  const labels = keys.map((key) => (unit === "day" ? `${key.slice(5, 7)}.${key.slice(8, 10)}` : key.replace("-", ".")));

  return { labels, unit, data };
}

/** 기간(since 이상 until 미만)의 매출. filter(검색어·결제수단·상품·유료/무료)는 합계·차트·표·결제 내역 모두에 적용한다. */
export async function getSalesSummary(since: Date, until: Date, filter: SalesFilter = NO_SALES_FILTER): Promise<SalesSummary> {
  const where: Prisma.PaymentGrantWhereInput = { createdAt: { gte: since, lt: until }, ...filterWhere(filter) };

  const [methodRows, paidRows, kindRows, series, recent] = await Promise.all([
    prisma.paymentGrant.groupBy({ by: ["method"], where, _sum: { amount: true }, _count: { _all: true } }),
    prisma.paymentGrant.groupBy({ by: ["method"], where: { AND: [where, { amount: { gt: 0 } }] }, _count: { _all: true } }),
    prisma.paymentGrant.groupBy({ by: ["kind"], where: { AND: [where, { amount: { gt: 0 } }] }, _sum: { amount: true }, _count: { _all: true } }),
    buildSeries(since, until, filterWhere(filter)),
    prisma.paymentGrant.findMany({
      where,
      include: { member: { select: { profile: { select: { name: true } }, photos: { where: { kind: PHOTO_KIND.FACE }, orderBy: { sortOrder: "asc" }, take: 1, select: { id: true } } } }, admin: { select: { name: true } } },
      orderBy: { id: "desc" },
      take:    100,
    }),
  ]);

  const byMethod = SALES_METHODS.map((method) => {
    const all  = methodRows.find((r) => r.method === method);
    const paid = paidRows.find((r) => r.method === method)?._count._all ?? 0;

    return { method, count: paid, free: (all?._count._all ?? 0) - paid, amount: all?._sum.amount ?? 0 };
  });
  const total    = byMethod.reduce((sum, r) => sum + r.amount, 0);
  const paid     = byMethod.reduce((sum, r) => sum + r.count, 0);

  return {
    total,
    paidCount: paid,
    freeCount: byMethod.reduce((sum, r) => sum + r.free, 0),
    byMethod,
    byKind:     SALES_KINDS.map((kind) => {
      const row = kindRows.find((r) => r.kind === kind);

      return { kind: kind as GrantKind, count: row?._count._all ?? 0, amount: row?._sum.amount ?? 0 };
    }),
    series,
    recent: recent.map((r): SalesRow => ({
      id:         Number(r.id),
      memberId:   Number(r.memberId),
      memberName: r.member.profile?.name ?? WITHDRAWN_NAME,
      photoId:    r.member.profile === null ? null : (r.member.photos[0] ? Number(r.member.photos[0].id) : null),
      kind:       r.kind as GrantKind,
      quantity:   r.quantity,
      method:     r.method as PayMethod,
      amount:     r.amount,
      reason:     r.reason,
      adminName:  r.admin?.name ?? null,
      createdAt:  r.createdAt,
    })),
  };
}
