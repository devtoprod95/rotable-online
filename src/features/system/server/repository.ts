import "server-only";
import { cache } from "react";
import { JOB_RUN_STATUS, JOB_STALE_MINUTES, JOB_WHEN_OFF, LOG_KEEP_DAYS, type SystemJobKey, type SystemLogKind } from "@/features/system/domain/system";
import { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";

/**
 * 서버 운영 기록 저장소(Prisma). 테이블명(system_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 기록을 남기는 함수(addLog)는 실패해도 본래 요청에 영향이 없도록 오류를 삼킨다. (마이그레이션 전에도 앱이 죽지 않는다)
 */

export interface JobRunRow {
  id:         number;
  jobKey:     string;
  trigger:    string;
  status:     string;
  message:    string;
  durationMs: number;
  startedAt:  Date;
  finishedAt: Date | null;
}

export interface LogRow {
  id:         number;
  title:      string;
  detail:     string;
  durationMs: number;
  createdAt:  Date;
}

export interface TableStat {
  name:  string;
  rows:  number;
  bytes: number;
}

export async function addLog(kind: SystemLogKind, title: string, detail = "", durationMs = 0): Promise<void> {
  try {
    await prisma.systemLog.create({ data: { kind, title: title.slice(0, 200), detail: detail.slice(0, 4000), durationMs } });
  } catch {
    // 기록 실패는 무시한다.
  }
}

export async function listLogs(kind: SystemLogKind, limit: number): Promise<LogRow[]> {
  const rows = await prisma.systemLog.findMany({ where: { kind }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: limit });

  return rows.map((r) => ({ id: Number(r.id), title: r.title, detail: r.detail, durationMs: r.durationMs, createdAt: r.createdAt }));
}

export async function countLogsSince(kind: SystemLogKind, since: Date): Promise<number> {
  return prisma.systemLog.count({ where: { kind, createdAt: { gte: since } } });
}

const toRunRow = (r: Awaited<ReturnType<typeof prisma.systemJobRun.findFirstOrThrow>>): JobRunRow => ({
  id:         Number(r.id),
  jobKey:     r.jobKey,
  trigger:    r.trigger,
  status:     r.status,
  message:    r.message,
  durationMs: r.durationMs,
  startedAt:  r.startedAt,
  finishedAt: r.finishedAt,
});

export async function listRuns(limit: number): Promise<JobRunRow[]> {
  const rows = await prisma.systemJobRun.findMany({ orderBy: [{ startedAt: "desc" }, { id: "desc" }], take: limit });

  return rows.map(toRunRow);
}

/** 실행 기록 한 쪽(최근 순). 서버 대시보드의 "최근 실행 기록"이 쓴다. 쪽 번호가 마지막 쪽을 넘으면 마지막 쪽으로 맞춘다. */
export async function listRunsPage(page: number, size: number): Promise<{ items: JobRunRow[]; total: number; page: number; size: number }> {
  const total = await prisma.systemJobRun.count();
  const safe  = Math.min(Math.max(1, page), Math.max(1, Math.ceil(total / size)));
  const rows  = await prisma.systemJobRun.findMany({ orderBy: [{ startedAt: "desc" }, { id: "desc" }], skip: (safe - 1) * size, take: size });

  return { items: rows.map(toRunRow), total, page: safe, size };
}

/** 작업마다 가장 최근 실행 기록(없으면 null). 작업 수만큼 따로 묻지 않고 id 를 한 번에 고른 뒤 한 번에 읽는다(쿼리 2번). 돌려주는 순서는 jobKeys 와 같다. */
export async function lastRunsOf(jobKeys: string[]): Promise<(JobRunRow | null)[]> {
  if (jobKeys.length === 0) {
    return [];
  }

  const schema = Prisma.raw(`"${getSchema()}"`);
  const ids    = await prisma.$queryRaw<{ id: bigint }[]>`
    SELECT DISTINCT ON (job_key) id
      FROM ${schema}.system_job_runs
     WHERE job_key = ANY(${jobKeys})
     ORDER BY job_key, started_at DESC, id DESC
  `;
  const rows   = await prisma.systemJobRun.findMany({ where: { id: { in: ids.map((r) => r.id) } } });
  const byKey  = new Map(rows.map((r) => [r.jobKey, toRunRow(r)]));

  return jobKeys.map((key) => byKey.get(key) ?? null);
}

/** 자동 실행이 꺼진 작업만 저장한다. 대시보드와 각 서버의 실행 시점에 캐시 없이 읽는다. */
export async function pausedJobKeys(): Promise<Set<string>> {
  const rows = await prisma.systemJobPause.findMany({ select: { jobKey: true } });

  return new Set(rows.map((row) => row.jobKey));
}

/** 요청 안에서만 공유한다. 회원별 면제와 별개로 해당 정지 스위치를 끄면 모든 회원에게 면제 규칙을 적용한다. */
export const getSuspensionPolicy = cache(async (exempt = false) => {
  if (exempt) {
    return { noReply: false, unpaid: false, pref: false };
  }

  const paused = await pausedJobKeys().catch((error: unknown) => {
    // 071 적용 전에는 스위치가 없으므로 기존 정지 규칙을 따른다.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021") {
      return new Set<string>();
    }
    throw error;
  });

  return {
    noReply: !paused.has("expire-no-reply"),
    unpaid:  !paused.has("suspend-unpaid-match"),
    pref:    !paused.has("suspend-pref-unsaved"),
  };
});

const jobLock = (key: SystemJobKey) => `system-job:${key}`;

/** 실행 선점과 같은 잠금을 사용한다. 이미 선점한 실행은 그대로 마치고 다음 예약부터 반영한다. */
export async function setJobSchedule(jobKey: SystemJobKey, enabled: boolean): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${jobLock(jobKey)}))`;
    if (enabled) {
      await tx.systemJobPause.deleteMany({ where: { jobKey } });
    } else {
      await tx.systemJobPause.upsert({ where: { jobKey }, create: { jobKey }, update: {} });
    }
  });
}

/**
 * 작업 실행을 선점한다. 이미 실행 중이면 null, 자동 실행을 껐으면 "paused"를 돌려준다.
 * 서버가 여러 개 떠도 한 곳만 실행하도록 트랜잭션 단위 advisory lock 으로 "실행 중 확인 + 기록 추가"를 한 번에 한다.
 */
export async function claimRun(jobKey: SystemJobKey, trigger: "schedule" | "manual"): Promise<{ id: number; paused: boolean } | null | "paused"> {
  return prisma.$transaction(async (tx) => {
    // 071 적용 전에는 기존 주기로 실행한다. 설정 테이블이 있는데 조회가 실패하면 실행하지 않는다.
    const [{ locked, ready }] = await tx.$queryRaw<{ locked: boolean; ready: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(hashtext(${jobLock(jobKey)})) AS locked,
             to_regclass(${`"${getSchema()}".system_job_pauses`}) IS NOT NULL AS ready
    `;
    if (!locked) {
      return null;
    }

    const paused = ready && (await tx.systemJobPause.findUnique({ where: { jobKey } })) !== null;
    if (trigger === "schedule" && paused && !JOB_WHEN_OFF[jobKey]) {
      return "paused" as const;
    }

    const staleBefore = new Date(Date.now() - JOB_STALE_MINUTES * 60_000);
    const running     = await tx.systemJobRun.count({ where: { jobKey, status: JOB_RUN_STATUS.RUNNING, startedAt: { gte: staleBefore } } });
    if (running > 0) {
      return null;
    }

    const run = await tx.systemJobRun.create({ data: { jobKey, trigger } });

    return { id: Number(run.id), paused };
  });
}

export async function finishRun(id: number, status: "success" | "failed", message: string, durationMs: number): Promise<void> {
  await prisma.systemJobRun.update({ where: { id: BigInt(id) }, data: { status, message: message.slice(0, 1000), durationMs, finishedAt: new Date() } });
}

/** 보관 기간이 지난 기록을 지운다. 지운 건수를 돌려준다. */
export async function purgeOldRecords(): Promise<{ logs: number; runs: number }> {
  const before = new Date(Date.now() - LOG_KEEP_DAYS * 86_400_000);
  const [logs, runs] = await Promise.all([
    prisma.systemLog.deleteMany({ where: { createdAt: { lt: before } } }),
    prisma.systemJobRun.deleteMany({ where: { startedAt: { lt: before }, status: { not: JOB_RUN_STATUS.RUNNING } } }),
  ]);

  return { logs: logs.count, runs: runs.count };
}

/** DB 왕복 시간(ms). 실패하면 null. */
export async function pingDatabase(): Promise<number | null> {
  const start = performance.now();

  try {
    await prisma.$queryRaw`SELECT 1`;

    return Math.round(performance.now() - start);
  } catch {
    return null;
  }
}

/** 이 앱 스키마의 테이블별 대략 행 수(통계값)와 크기(바이트). */
export async function tableStats(): Promise<TableStat[]> {
  const rows = await prisma.$queryRaw<{ name: string; rows: bigint; bytes: bigint }[]>`
    SELECT c.relname AS name, GREATEST(c.reltuples, 0)::bigint AS rows, pg_total_relation_size(c.oid)::bigint AS bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = ${getSchema()} AND c.relkind = 'r'
    ORDER BY bytes DESC, name
  `;

  return rows.map((r) => ({ name: r.name, rows: Number(r.rows), bytes: Number(r.bytes) }));
}

export async function migrationSummary(): Promise<{ count: number; latest: string | null; latestAt: Date | null }> {
  const rows = await prisma.$queryRaw<{ name: string; executed_at: Date }[]>`SELECT name, executed_at FROM schema_migrations ORDER BY name DESC`;

  return { count: rows.length, latest: rows[0]?.name ?? null, latestAt: rows[0]?.executed_at ?? null };
}

/** 한 종류의 기록을 모두 지운다. 지운 건수를 돌려준다. */
export async function clearLogs(kind: SystemLogKind): Promise<number> {
  return (await prisma.systemLog.deleteMany({ where: { kind } })).count;
}
