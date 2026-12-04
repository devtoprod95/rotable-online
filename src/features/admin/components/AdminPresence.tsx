"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ADMIN_PRESENCE_PING_SECS } from "@/features/system/domain/system";

/**
 * 화면을 열어 둔 동안 지금 보는 경로를 서버에 알린다(서버 대시보드의 "접속 중인 관리자").
 * 화면에는 아무것도 그리지 않고, 탭이 숨겨져 있으면 알리지 않는다. adminFetch 를 쓰지 않는 이유: 처리 중 표시가 깜빡이면 안 된다.
 */
export function AdminPresence() {
  const pathname = usePathname();

  useEffect(() => {
    const ping = () => {
      if (document.visibilityState === "visible") {
        void fetch("/api/admin/presence", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: pathname }), keepalive: true }).catch(() => undefined);
      }
    };

    ping();
    const timer = setInterval(ping, ADMIN_PRESENCE_PING_SECS * 1000);
    document.addEventListener("visibilitychange", ping);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [pathname]);

  return null;
}
