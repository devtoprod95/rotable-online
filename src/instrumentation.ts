import type { Instrumentation } from "next";

/** 서버가 뜰 때 한 번: 예약 작업 등록, 큐 워커 시작. 빌드 중에는 실행하지 않는다. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }

  const { startScheduler } = await import("@/features/system/server/scheduler");
  startScheduler();

  const { startQueueWorker } = await import("@/features/system/server/queue");
  startQueueWorker();

  // 어디서도 잡지 않은 오류도 운영진 텔레그램으로 알린다(Node 런타임 전용 코드는 별도 모듈에 둔다).
  const { registerProcessErrorHandlers } = await import("@/features/system/server/process-errors");
  registerProcessErrorHandlers();
}

/** 대시보드용 요청 정보만 추린다. 쿠키, 인증 정보, 액션 식별자는 기록하지 않는다. */
function requestDiagnostics(headers: Parameters<Instrumentation.onRequestError>[1]["headers"]): string[] {
  const read = (name: string) => {
    const value = headers[name];
    return (Array.isArray(value) ? value[0] : value)?.replace(/[\r\n\t]/g, " ").trim() ?? "";
  };

  const origin = read("origin");
  let source   = origin || "없음";
  if (origin && origin !== "null") {
    try {
      const url = new URL(origin);
      source    = ["http:", "https:"].includes(url.protocol) ? url.origin.slice(0, 300) : "형식 오류";
    } catch {
      source = "형식 오류";
    }
  }

  return [
    `User-Agent: ${read("user-agent").slice(0, 512) || "없음"}`,
    `Content-Type: ${read("content-type").split(";")[0].trim().slice(0, 128) || "없음"}`,
    `Next-Action: ${headers["next-action"] !== undefined ? "있음" : "없음"}`,
    `Origin: ${source}`,
  ];
}

/** 요청 정보는 서버 오류 상세에만 추가하고 텔레그램 알림에는 포함하지 않는다. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { addLog }      = await import("@/features/system/server/repository");
  const { reportError } = await import("@/features/system/server/error-report");
  const err        = error instanceof Error ? error : new Error(String(error));
  const digest     = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : "";

  await addLog(
    "error",
    err.message || err.name,
    [
      `${request.method} ${request.path.split("?")[0]}`,
      `route: ${context.routePath} (${context.routeType})`,
      digest ? `digest: ${digest}` : "",
      ...requestDiagnostics(request.headers),
      err.stack ?? "",
    ].filter(Boolean).join("\n"),
  );

  // 리다이렉트·404 처럼 Next 가 흐름 제어용으로 던지는 것은 오류가 아니다.
  // "resumable slots" 는 배포 직후 이전 화면을 열어 둔 브라우저가 보낸 요청에서 React 가 클라이언트 렌더링으로 스스로 복구하는 경고라 알리지 않는다(system_logs 에는 남는다).
  const selfRecovered = err.message.includes("Couldn't find all resumable slots");
  if (!digest.startsWith("NEXT_") && !selfRecovered) {
    await reportError(err, { where: "요청", method: request.method, path: request.path.split("?")[0], route: `${context.routePath} (${context.routeType})` });
  }
};
