import type { Instrumentation } from "next";

/** 서버가 뜰 때 한 번: 예약 작업 등록, 큐 워커 시작. 빌드 중에는 실행하지 않는다. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }

  const { startScheduler } = await import("@/server/scheduler");
  startScheduler();

  const { startQueueWorker } = await import("@/server/queue");
  startQueueWorker();
}

/** 서버 오류를 system_logs 에 남긴다. 헤더·쿠키·쿼리스트링은 남기지 않는다. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { addLog } = await import("@/server/repositories/system");
  const err        = error instanceof Error ? error : new Error(String(error));
  const digest     = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : "";

  await addLog(
    "error",
    err.message || err.name,
    [`${request.method} ${request.path.split("?")[0]}`, `route: ${context.routePath} (${context.routeType})`, digest ? `digest: ${digest}` : "", err.stack ?? ""].filter(Boolean).join("\n"),
  );
};
