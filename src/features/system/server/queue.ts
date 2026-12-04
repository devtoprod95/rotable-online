import "server-only";
import { Queue, Worker } from "bullmq";
import { QUEUE_JOBS, QUEUE_NAME, isQueueJobName, type QueueJobName } from "@/features/system/domain/system";
import { addLog } from "@/features/system/server/repository";
import { QUEUE_HANDLERS } from "@/features/system/server/queue-handlers";
import { createRedis, getRedis, isRedisConfigured, isRedisEnabled, queueMode } from "@/shared/server/redis";

/**
 * 작업 큐(BullMQ + Redis). 라라벨의 QUEUE_CONNECTION 처럼 환경변수로 고른다.
 *   QUEUE_CONNECTION=sync  (기본, 로컬) 큐에 넣는 즉시 그 자리에서 동기로 실행한다. Redis 가 필요 없다.
 *   QUEUE_CONNECTION=redis (운영)       Redis 에 쌓고 워커가 비동기로 처리한다. REDIS_URL 이 필요하다.
 * 워커는 웹 서버와 같은 프로세스에서 돈다(instrumentation.ts 의 register). 작업이 무거워지면 워커만 따로 띄운다.
 */
const globalForQueue = globalThis as unknown as { queue?: Queue; worker?: Worker };

export { isRedisEnabled as isQueueEnabled, queueMode };

export function getQueue(): Queue | null {
  if (!isRedisEnabled()) {
    return null;
  }

  return (globalForQueue.queue ??= new Queue(QUEUE_NAME, {
    connection:        getRedis()!,
    defaultJobOptions: {
      attempts:         3,
      backoff:          { type: "exponential", delay: 5_000 },
      removeOnComplete: { age: 86_400, count: 1_000 },
      removeOnFail:     { age: 14 * 86_400 },
    },
  }));
}

/**
 * 작업을 큐에 넣는다. sync 모드는 바로 실행하고(실패하면 throw) "sync" 를, redis 모드는 작업 id 를 돌려준다.
 * redis 모드인데 REDIS_URL 이 없으면 throw.
 */
export async function enqueue(name: QueueJobName, data: Record<string, unknown> = {}): Promise<string> {
  if (queueMode() === "sync") {
    await QUEUE_HANDLERS[name](data);

    return "sync";
  }

  const queue = getQueue();
  if (queue === null) {
    throw new Error("QUEUE_CONNECTION=redis 인데 REDIS_URL 이 없어요.");
  }

  const job = await queue.add(name, data);

  return job.id ?? "";
}

/** 큐 작업을 처리하는 워커를 띄운다. 서버가 뜰 때 한 번. */
export function startQueueWorker(): void {
  if (!isRedisEnabled() || globalForQueue.worker) {
    return;
  }

  const worker = new Worker(
    QUEUE_NAME,
    async (job) => {
      if (!isQueueJobName(job.name)) {
        throw new Error(`알 수 없는 작업이에요: ${job.name}`);
      }

      return QUEUE_HANDLERS[job.name](job.data);
    },
    { connection: createRedis(), concurrency: 5 },
  );

  // 재시도를 모두 쓰고도 실패한 작업만 서버 오류 기록(system_logs)에 남긴다.
  worker.on("failed", (job, error) => {
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      void addLog("error", `큐 작업 실패: ${QUEUE_JOBS[job.name as QueueJobName]?.label ?? job.name}`, `${error.message}\n${error.stack ?? ""}`);
      void import("@/features/system/server/error-report").then(({ reportError }) => reportError(error, { where: "작업 큐", extra: QUEUE_JOBS[job.name as QueueJobName]?.label ?? job.name }));
    }
  });
  worker.on("error", (error) => {
    console.error(`[queue] ${error.message}`);
    void import("@/features/system/server/error-report").then(({ reportError }) => reportError(error, { where: "작업 큐" }));
  });

  globalForQueue.worker = worker;
  console.log("[queue] 워커를 시작했어요.");
}

export interface QueueStatus {
  counts:  { waiting: number; active: number; delayed: number; completed: number; failed: number };
  workers: number;
  failed:  { id: string; name: string; reason: string; attempts: number; at: Date | null }[];
}

const withTimeout = <T,>(job: Promise<T>, ms: number): Promise<T> =>
  Promise.race([job, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Redis 응답 없음")), ms))]);

/** 큐 현황. Redis 에 닿지 못하면 3초 뒤 null. */
export async function getQueueStatus(): Promise<QueueStatus | null> {
  const queue = getQueue();
  if (queue === null) {
    return null;
  }

  try {
    return await withTimeout(
      (async () => {
        const [counts, workers, failed] = await Promise.all([
          queue.getJobCounts("waiting", "active", "delayed", "completed", "failed"),
          queue.getWorkers(),
          queue.getFailed(0, 9),
        ]);

        return {
          counts:  { waiting: counts.waiting ?? 0, active: counts.active ?? 0, delayed: counts.delayed ?? 0, completed: counts.completed ?? 0, failed: counts.failed ?? 0 },
          workers: workers.length,
          failed:  failed.map((j) => ({ id: j.id ?? "", name: j.name, reason: j.failedReason ?? "", attempts: j.attemptsMade, at: j.finishedOn ? new Date(j.finishedOn) : null })),
        };
      })(),
      3_000,
    );
  } catch {
    return null;
  }
}

/** Redis 왕복 시간(ms). 접속 정보가 없으면 undefined, 실패하면 null. */
export async function pingRedis(): Promise<number | null | undefined> {
  if (!isRedisConfigured()) {
    return undefined;
  }

  const redis = getRedis();
  if (redis === null) {
    return null;
  }

  const start = performance.now();

  try {
    await withTimeout(redis.ping(), 3_000);

    return Math.round(performance.now() - start);
  } catch {
    return null;
  }
}
