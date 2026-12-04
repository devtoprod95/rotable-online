"use client";

import { isIgnorableClientError } from "@/features/system/lib/error-filter";

/**
 * 화면(브라우저) 오류를 운영진에게 보고한다(/api/errors → 서버 reportError → 텔레그램). 회원·관리자 오류 화면(error.tsx)·global-error 가 같이 쓴다.
 * 시스템 고장이 아닌 것은 보내지 않는다(isIgnorableClientError). 보고가 실패해도 화면에는 영향이 없다.
 */

export function reportClientError(error: unknown, area: "site" | "admin" = window.location.pathname.startsWith("/admin") ? "admin" : "site"): void {
  const err = (error instanceof Error ? error : new Error(String(error))) as Error & { digest?: string };
  if (isIgnorableClientError(err)) {
    return;
  }

  void fetch("/api/errors", {
    method:    "POST",
    headers:   { "Content-Type": "application/json" },
    body:      JSON.stringify({ message: err.message, digest: err.digest, path: window.location.pathname, area }),
    keepalive: true,
  }).catch(() => undefined);
}
