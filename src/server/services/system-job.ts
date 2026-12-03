import "server-only";
import { JOB_RUN_STATUS, type SystemJobKey } from "@/domain/system";
import { JOB_HANDLERS } from "@/server/jobs";
import { claimRun, finishRun } from "@/server/repositories/system";

export type RunJobResult = { ok: true; message: string } | { ok: false; message: string };

/** 예약 작업 하나를 실행하고 결과를 system_job_runs 에 남긴다. 예약(croner)과 관리자의 [지금 실행]이 같은 함수를 쓴다. */
export async function runJob(key: SystemJobKey, trigger: "schedule" | "manual"): Promise<RunJobResult> {
  let runId: number | null;

  try {
    runId = await claimRun(key, trigger);
  } catch (error) {
    return { ok: false, message: `실행을 시작하지 못했어요. 마이그레이션(024)을 했는지 확인해 주세요. (${error instanceof Error ? error.message : String(error)})`.slice(0, 300) };
  }

  if (runId === null) {
    return { ok: false, message: "이미 실행 중인 작업이에요." };
  }

  const start = performance.now();

  try {
    const message = await JOB_HANDLERS[key]();
    await finishRun(runId, JOB_RUN_STATUS.SUCCESS, message, Math.round(performance.now() - start));

    return { ok: true, message };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(runId, JOB_RUN_STATUS.FAILED, message, Math.round(performance.now() - start)).catch(() => undefined);

    return { ok: false, message };
  }
}
