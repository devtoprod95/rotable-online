"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatusScreen } from "@/components/StatusScreen";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form-ui";

/** 화면을 그리다 예상하지 못한 오류가 나면 빈 화면 대신 이 화면을 보여 준다. (Next 16 은 reset 대신 retry) */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    // 운영진에게 알린다(서버가 같은 오류는 한 번만 보낸다). 실패해도 화면에는 영향이 없다.
    const err = error instanceof Error ? error : new Error(String(error));
    void fetch("/api/errors", {
      method:    "POST",
      headers:   { "Content-Type": "application/json" },
      body:      JSON.stringify({ message: err.message, digest: (err as Error & { digest?: string }).digest, path: window.location.pathname, area: "site" }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <StatusScreen title="문제가 생겼어요" message="일시적인 오류예요. 잠시 후 다시 시도해 주세요. 계속되면 운영팀에 알려 주세요.">
      <button type="button" onClick={() => retry()} className={primaryButtonClass}>
        다시 시도
      </button>
      <Link href="/" className={secondaryButtonClass}>
        처음으로
      </Link>
    </StatusScreen>
  );
}
