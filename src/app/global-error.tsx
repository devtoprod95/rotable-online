"use client";

import { useEffect } from "react";

/**
 * 루트 레이아웃에서 난 오류용. 레이아웃을 대체하므로 html·body 를 직접 그리고, 전역 CSS 에 기대지 않고 인라인 스타일만 쓴다.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  // 운영진에게 알린다(/api/errors → 텔레그램). 실패해도 화면에는 영향이 없다.
  useEffect(() => {
    const err = error instanceof Error ? error : new Error(String(error));
    void fetch("/api/errors", {
      method:    "POST",
      headers:   { "Content-Type": "application/json" },
      body:      JSON.stringify({ message: err.message, digest: (err as Error & { digest?: string }).digest, path: window.location.pathname, area: window.location.pathname.startsWith("/admin") ? "admin" : "site" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <html lang="ko">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#fff5fa" }}>
        <main style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center" }}>
          <h1 style={{ margin: 0, fontSize: 20 }}>문제가 생겼어요</h1>
          <p style={{ margin: 0, color: "#71717a", fontSize: 14 }}>일시적인 오류예요. 잠시 후 다시 시도해 주세요.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ border: 0, borderRadius: 16, background: "#ff2d8a", color: "#fff", fontWeight: 700, fontSize: 16, padding: "12px 24px" }}
          >
            다시 시도
          </button>
        </main>
      </body>
    </html>
  );
}
