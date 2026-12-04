import "server-only";
import { reportError } from "@/features/system/server/error-report";

/** 어디서도 잡지 않은 오류(비동기 작업 포함)도 운영진 텔레그램으로 알린다. instrumentation register() 에서 Node 런타임일 때 한 번 부른다. */
export function registerProcessErrorHandlers(): void {
  const globalForErrors = globalThis as unknown as { errorHandlersAdded?: boolean };
  if (globalForErrors.errorHandlersAdded) {
    return;
  }
  globalForErrors.errorHandlersAdded = true;

  process.on("unhandledRejection", (reason) => {
    console.error("[unhandledRejection]", reason);
    void reportError(reason, { where: "처리되지 않은 비동기 오류" });
  });
  process.on("uncaughtException", (error) => {
    console.error("[uncaughtException]", error);
    void reportError(error, { where: "처리되지 않은 예외" });
  });
}
