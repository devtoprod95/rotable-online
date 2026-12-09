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

const KST_OFFSET_MS = 9 * 3_600_000; // 한국 시간(UTC+9, 서머타임 없음). 날짜 구분은 한국 시간 기준이다

const kstDate = (at: Date): string => new Date(at.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);

/**
 * 접속 기록 보관 경계. date = 이 날짜(한국 시간) 0시 이전은 원본(marketing_visits)을 지우고 스냅샷(marketing_visit_snapshot)로만 남긴다.
 * at = 그 0시의 시각. 최근 VISIT_KEEP_DAYS 일(오늘 포함)은 원본을 읽는다.
 */
function retentionCutoff(now: Date = new Date()): { date: string; at: Date } {
  const day = new Date(`${kstDate(now)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - VISIT_KEEP_DAYS);

  return { date: day.toISOString().slice(0, 10), at: new Date(day.getTime() - KST_OFFSET_MS) };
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

  const cutoff    = retentionCutoff();
  const useSnapshot  = since === null || since < cutoff.at; // 기간이 보관 기간보다 길면 지난 날짜는 스냅샷에서 읽는다
  const snapshotFrom = since === null ? "1970-01-01" : kstDate(since);

  const [rawRows, snapshotRows, memberRows] = await Promise.all([
    // 보관 기간 안의 접속(원본). 가입해서 남은 오래된 접속은 이미 스냅샷에 들어갔으므로 보관 경계 이후만 읽는다
    prisma.$queryRaw<{ source: string; visits: bigint; visitors: bigint }[]>`
      SELECT source, COUNT(*) AS visits, COUNT(DISTINCT visitor_key) AS visitors
        FROM ${schema}.marketing_visits
       WHERE created_at >= ${from} AND created_at >= ${cutoff.at}
       GROUP BY source
    `,
    useSnapshot
      ? prisma.$queryRaw<{ source: string; visits: bigint; visitors: bigint }[]>`
          SELECT source, COALESCE(SUM(visits), 0) AS visits, COALESCE(SUM(visitors), 0) AS visitors
            FROM ${schema}.marketing_visit_snapshot
           WHERE visit_date >= ${snapshotFrom}::date AND visit_date < ${cutoff.date}::date
           GROUP BY source
        `
      : Promise.resolve([]),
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

  for (const r of [...rawRows, ...snapshotRows]) {
    const found = row(r.source);
    found.visits   += Number(r.visits);
    found.visitors += Number(r.visitors); // 날짜가 다른 방문자는 합쳐 센다(같은 사람이 다른 날 오면 중복)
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
 * 보관 기간이 지난 접속 기록을 스냅샷(marketing_visit_snapshot)에 옮기고 지운다. "모니터링 기록 정리" 예약 작업(purge-system-logs)이 매일 부른다.
 * 집계: 아직 집계하지 않은 날짜(집계된 마지막 날짜 이후 ~ 보관 경계 이전)를 하루 단위로 한 번만 넣는다. 가입 회원에 연결되어 남기는 접속도 그날의 합계에는 들어간다.
 * 삭제: 보관 경계 이전의 접속 중 가입 회원이 가리키지 않는 것만 지운다(지우면 그 회원의 유입 경로가 사라진다).
 * 집계와 삭제는 한 트랜잭션이다. 돌려주는 값 = 집계한 날짜·경로 수, 지운 접속 수.
 */
export async function snapshotAndPurgeVisits(): Promise<{ rolled: number; purged: number }> {
  const schema = Prisma.raw(`"${getSchema()}"`);
  const cutoff = retentionCutoff();

  return prisma.$transaction(async (tx) => {
    const rolled = await tx.$executeRaw`
      INSERT INTO ${schema}.marketing_visit_snapshot (visit_date, source, visits, visitors)
      SELECT (created_at AT TIME ZONE 'Asia/Seoul')::date, source, COUNT(*), COUNT(DISTINCT visitor_key)
        FROM ${schema}.marketing_visits
       WHERE created_at < ${cutoff.at}
         AND (created_at AT TIME ZONE 'Asia/Seoul')::date > COALESCE((SELECT MAX(visit_date) FROM ${schema}.marketing_visit_snapshot), DATE '1970-01-01')
       GROUP BY 1, source
      ON CONFLICT (visit_date, source) DO NOTHING
    `;
    const purged = await tx.marketingVisit.deleteMany({ where: { createdAt: { lt: cutoff.at }, signups: { none: {} } } });

    return { rolled, purged: purged.count };
  });
}
