import "server-only";
import { Cron } from "croner";
import { SCHEDULER_TIMEZONE, SYSTEM_JOBS } from "@/features/system/domain/system";
import { runJob } from "@/features/system/server/system-job";

/**
 * 예약 작업 등록(croner). instrumentation.ts 의 register() 에서 서버가 뜰 때 한 번 부른다.
 * 서버가 여러 개 떠도 runJob 의 claimRun 이 한 곳만 실행하게 막는다.
 */
const globalForScheduler = globalThis as unknown as { schedulerStarted?: boolean };

export function startScheduler(): void {
  if (globalForScheduler.schedulerStarted) {
    return;
  }
  globalForScheduler.schedulerStarted = true;

  for (const job of SYSTEM_JOBS) {
    new Cron(job.cron, { timezone: SCHEDULER_TIMEZONE, protect: true, name: job.key }, async () => {
      const result = await runJob(job.key, "schedule");
      if (!result.ok) {
        console.error(`[scheduler] ${job.key} 실패: ${result.message}`);
      }
    });
  }

  console.log(`[scheduler] 예약 작업 ${SYSTEM_JOBS.length}개를 등록했어요.`);
}

/** 다음 실행 시각(표시용). 작업을 등록하지 않고 계산만 한다. */
export const nextRunOf = (cron: string): Date | null => new Cron(cron, { timezone: SCHEDULER_TIMEZONE }).nextRun();
