import "server-only";
import { ORDER_KIND, ORDER_STATUS } from "@/features/payment/domain/payment";
import { VISIT_KEEP_DAYS, type TrafficSource } from "@/features/marketing/domain/traffic-source";
import { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";

/**
 * 유입 경로 저장소(Prisma). 테이블명(marketing_visits)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 접속·가입·승인·결제 수는 저장하지 않고 조회할 때 센다. 경로의 원본은 marketing_visits.source 하나다.
 */

/** 접속을 기록하고 기록 id 를 돌려준다. */
export async function recordVisit(source: TrafficSource, visitorKey: string): Promise<number> {
  const row = await prisma.marketingVisit.create({ data: { source, visitorKey }, select: { id: true } });

  return Number(row.id);
}

/** 쿠키에서 읽은 접속 기록 id 가 실제로 있으면 그 id, 없거나 이상하면 null. 가입이 없는 id 때문에 실패하지 않게 한다. */
export async function findVisitId(raw: string | undefined): Promise<bigint | null> {
  if (raw === undefined || !/^\d{1,15}$/.test(raw)) {
    return null;
  }

  const row = await prisma.marketingVisit.findUnique({ where: { id: BigInt(raw) }, select: { id: true } });

  return row?.id ?? null;
}

export interface TrafficRow {
  source:   string; // TrafficSource 또는 "untracked"
  visits:   number; // 접속 기록 수
  visitors: number; // 고유 방문자(visitor_key)
  signups:  number;
  approved: number;
  paid:     number; // 매칭권 결제(결제 완료)한 회원 수
}

/** 경로별 집계. since 이후 접속, since 이후 가입한 회원(가입 시각 기준)을 센다. null = 전체 기간. */
export async function listTrafficRows(since: Date | null): Promise<TrafficRow[]> {
  const schema = Prisma.raw(`"${getSchema()}"`);
  const from   = since ?? new Date(0);

  const [visitRows, memberRows] = await Promise.all([
    prisma.$queryRaw<{ source: string; visits: bigint; visitors: bigint }[]>`
      SELECT source, COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS visitors
        FROM ${schema}.marketing_visits
       WHERE created_at >= ${from}
       GROUP BY source
    `,
    prisma.$queryRaw<{ source: string; signups: bigint; approved: bigint; paid: bigint }[]>`
      SELECT COALESCE(v.source, 'untracked') AS source,
             COUNT(*) AS signups,
             COUNT(*) FILTER (WHERE a.approved_at IS NOT NULL) AS approved,
             COUNT(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM ${schema}.payment_orders o
                WHERE o.member_id = a.id AND o.kind = ${ORDER_KIND.MATCH} AND o.status = ${ORDER_STATUS.CONFIRMED}
             )) AS paid
        FROM ${schema}.member_accounts a
        LEFT JOIN ${schema}.marketing_visits v ON v.id = a.signup_visit_id
       WHERE a.created_at >= ${from}
       GROUP BY COALESCE(v.source, 'untracked')
    `,
  ]);

  const map = new Map<string, TrafficRow>();
  const row = (source: string): TrafficRow => {
    const found = map.get(source) ?? { source, visits: 0, visitors: 0, signups: 0, approved: 0, paid: 0 };
    map.set(source, found);

    return found;
  };

  for (const r of visitRows) {
    Object.assign(row(r.source), { visits: Number(r.visits), visitors: Number(r.visitors) });
  }

  for (const r of memberRows) {
    Object.assign(row(r.source), { signups: Number(r.signups), approved: Number(r.approved), paid: Number(r.paid) });
  }

  return [...map.values()];
}

export type TrafficCounts = Omit<TrafficRow, "source">;

export const NO_TRAFFIC: TrafficCounts = { visits: 0, visitors: 0, signups: 0, approved: 0, paid: 0 };

/** 최근 days 일(null = 전체)의 경로별 집계. 경로 이름으로 바로 찾을 수 있게 Map 으로 돌려준다. */
export async function getTrafficBySource(days: number | null): Promise<Map<string, TrafficCounts>> {
  const rows = await listTrafficRows(days === null ? null : new Date(Date.now() - days * 86_400_000));

  return new Map(rows.map((r) => [r.source, r]));
}

/**
 * 보관 기간(VISIT_KEEP_DAYS)이 지난 접속 기록을 지운다. 가입 회원이 가리키는 기록은 남긴다(지우면 그 회원의 유입 경로가 사라진다).
 * "모니터링 기록 정리" 예약 작업(purge-system-logs)이 매일 부른다. 지운 건수를 돌려준다.
 */
export async function purgeOldVisits(): Promise<number> {
  const before = new Date(Date.now() - VISIT_KEEP_DAYS * 86_400_000);
  const result = await prisma.marketingVisit.deleteMany({ where: { createdAt: { lt: before }, signups: { none: {} } } });

  return result.count;
}
