import "server-only";
import { ADMIN_PUSH } from "@/features/push/domain/admin-push";
import { JOB_RUN_STATUS, SYSTEM_JOBS, type SystemJobKey } from "@/features/system/domain/system";
import { reportError } from "@/features/system/server/error-report";
import { sendPushToAdmins } from "@/features/push/server/push";
import { JOB_HANDLERS } from "@/features/system/server/jobs";
import { claimRun, finishRun } from "@/features/system/server/repository";

export type RunJobResult = { ok: true; message: string } | { ok: false; message: string };

/** 예약 작업 하나를 실행하고 결과를 system_job_runs 에 남긴다. 예약(croner)과 관리자의 [지금 실행]이 같은 함수를 쓴다. */
export async function runJob(key: SystemJobKey, trigger: "schedule" | "manual"): Promise<RunJobResult> {
  let claim: Awaited<ReturnType<typeof claimRun>>;

  try {
    claim = await claimRun(key, trigger);
  } catch (error) {
    return { ok: false, message: `실행을 시작하지 못했어요. (${error instanceof Error ? error.message : String(error)})`.slice(0, 300) };
  }

  if (claim === "paused") {
    return { ok: true, message: "자동 실행이 꺼져 있어 이번 예약을 건너뛰었어요." };
  }

  if (claim === null) {
    return { ok: false, message: "이미 실행 중인 작업이에요." };
  }

  const runId = claim.id;
  const start = performance.now();

  try {
    const message = await JOB_HANDLERS[key](claim.paused);
    await finishRun(runId, JOB_RUN_STATUS.SUCCESS, message, Math.round(performance.now() - start));

    return { ok: true, message };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await finishRun(runId, JOB_RUN_STATUS.FAILED, message, Math.round(performance.now() - start)).catch(() => undefined);
    // 운영진에게 알린다(알림 실패는 무시). 예약 실행만 알린다(관리자가 직접 누른 실행은 화면에서 바로 본다).
    await reportError(error, { where: "예약 작업", extra: `${key} (${trigger === "schedule" ? "예약" : "수동"})` });
    if (trigger === "schedule") {
      await sendPushToAdmins(ADMIN_PUSH.JOB_FAILED, `${SYSTEM_JOBS.find((job) => job.key === key)?.label ?? key} 작업이 실패했어요. 서버 대시보드에서 확인해 주세요.`).catch(() => undefined);
    }

    return { ok: false, message };
  }
}
