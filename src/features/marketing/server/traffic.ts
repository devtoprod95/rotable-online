import "server-only";
import { TICKET_KIND, TICKET_STATUS } from "@/features/payment/domain/payment";
import { TRAFFIC_METRICS, TRAFFIC_ROW_ORDER, VISIT_KEEP_DAYS, type TrafficMetric, type TrafficSeries, type TrafficSource } from "@/features/marketing/domain/traffic-source";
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

const WEEKLY_OVER_DAYS = 90; // 날짜별 막대가 이보다 많으면 주별로 묶는다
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
               SELECT 1 FROM ${schema}.payment_tickets o
                WHERE o.member_id = a.id AND o.kind = ${TICKET_KIND.MATCH} AND o.status = ${TICKET_STATUS.CONFIRMED}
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

/** since(null = 전체) 이후의 경로별 집계. 경로 이름으로 바로 찾을 수 있게 Map 으로 돌려준다. */
export async function getTrafficBySource(since: Date | null): Promise<Map<string, TrafficCounts>> {
  const rows = await listTrafficRows(since);

  return new Map(rows.map((r) => [r.source, r]));
}

/**
 * 날짜별 추이. 한국 시간 기준. [since, until) 구간(null = 끝 없음)을 날짜별로, 날짜가 90개를 넘으면 7일씩 묶은 주별로 돌려준다. 집계 기준은 listTrafficRows 와 같다:
 * 방문자 = 접속일(보관 기간이 지난 날짜는 스냅샷), 가입·승인·결제 = 가입일로 묶은 회원 수. 저장하지 않고 조회할 때 센다.
 */
export async function getTrafficSeries(since: Date | null, until: Date | null, now: Date = new Date()): Promise<TrafficSeries> {
  const schema = Prisma.raw(`"${getSchema()}"`);
  const cutoff = retentionCutoff();
  const from   = since ?? new Date(0);
  const to     = until ?? new Date("9999-01-01T00:00:00Z");

  const useSnapshot  = since === null || since < cutoff.at;
  const snapshotFrom = since === null ? "1970-01-01" : kstDate(since);
  const snapshotTo   = until !== null && kstDate(until) < cutoff.date ? kstDate(until) : cutoff.date;

  const [rawRows, snapshotRows, memberRows] = await Promise.all([
    prisma.$queryRaw<{ bucket: string; source: string; visitors: bigint }[]>`
      SELECT to_char(created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS bucket, source, COUNT(DISTINCT visitor_key) AS visitors
        FROM ${schema}.marketing_visits
       WHERE created_at >= ${from} AND created_at >= ${cutoff.at} AND created_at < ${to}
       GROUP BY 1, source
    `,
    useSnapshot
      ? prisma.$queryRaw<{ bucket: string; source: string; visitors: bigint }[]>`
          SELECT to_char(visit_date, 'YYYY-MM-DD') AS bucket, source, SUM(visitors) AS visitors
            FROM ${schema}.marketing_visit_snapshot
           WHERE visit_date >= ${snapshotFrom}::date AND visit_date < ${snapshotTo}::date
           GROUP BY 1, source
        `
      : Promise.resolve([]),
    prisma.$queryRaw<{ bucket: string; source: string; signups: bigint; approved: bigint; paid: bigint }[]>`
      SELECT to_char(a.created_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD') AS bucket,
             COALESCE(v.source, 'untracked') AS source,
             COUNT(*) AS signups,
             COUNT(*) FILTER (WHERE a.approved_at IS NOT NULL) AS approved,
             COUNT(*) FILTER (WHERE EXISTS (
               SELECT 1 FROM ${schema}.payment_tickets o
                WHERE o.member_id = a.id AND o.kind = ${TICKET_KIND.MATCH} AND o.status = ${TICKET_STATUS.CONFIRMED}
             )) AS paid
        FROM ${schema}.member_accounts a
        LEFT JOIN ${schema}.marketing_visits v ON v.id = a.signup_visit_id
       WHERE a.created_at >= ${from} AND a.created_at < ${to}
       GROUP BY 1, COALESCE(v.source, 'untracked')
    `,
  ]);

  // 가로축: 시작 날짜~끝 날짜(끝이 없으면 오늘, 시작이 없으면 가장 이른 기록의 날짜부터). 비는 날도 0으로 채운다.
  const today            = kstDate(now);
  const keys: string[]   = [];
  const labels: string[] = [];
  const earliest         = [...rawRows, ...snapshotRows, ...memberRows].map((r) => r.bucket).sort()[0];
  const start            = since === null ? (earliest ?? today) : kstDate(since);
  const end              = until === null ? today : kstDate(new Date(until.getTime() - 1));

  for (const day = new Date(`${start}T00:00:00Z`); day.toISOString().slice(0, 10) <= end; day.setUTCDate(day.getUTCDate() + 1)) {
    keys.push(day.toISOString().slice(0, 10));
    labels.push(day.toISOString().slice(5, 10));
  }

  const index = new Map(keys.map((key, i) => [key, i]));
  const data  = Object.fromEntries(TRAFFIC_METRICS.map((m) => [m.value, Object.fromEntries(TRAFFIC_ROW_ORDER.map((source) => [source, keys.map(() => 0)]))])) as TrafficSeries["data"];
  const put   = (metric: TrafficMetric, source: string, bucket: string, value: bigint) => {
    const i = index.get(bucket);
    if (i !== undefined && data[metric][source] !== undefined) {
      data[metric][source][i] += Number(value);
    }
  };

  for (const r of [...rawRows, ...snapshotRows]) {
    put("visitors", r.source, r.bucket, r.visitors);
  }

  for (const r of memberRows) {
    put("signups", r.source, r.bucket, r.signups);
    put("approved", r.source, r.bucket, r.approved);
    put("paid", r.source, r.bucket, r.paid);
  }

  if (keys.length <= WEEKLY_OVER_DAYS) {
    return { labels, unit: "day", data };
  }

  // 날짜가 너무 많으면 7일씩 묶는다(방문자는 날짜별 합을 더하므로 다른 날 다시 온 같은 분은 중복).
  const weekLabels = labels.filter((_, i) => i % 7 === 0).map((label) => `${label}~`);
  for (const metric of Object.keys(data) as TrafficMetric[]) {
    for (const source of Object.keys(data[metric])) {
      data[metric][source] = weekLabels.map((_, w) => data[metric][source].slice(w * 7, w * 7 + 7).reduce((a, b) => a + b, 0));
    }
  }

  return { labels: weekLabels, unit: "week", data };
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
