"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { MEMBER_EVENTS_URL } from "@/features/system/domain/realtime";

/**
 * 서버가 알리면 화면을 새로고침 없이 다시 읽는다(SSE). 화면에는 아무것도 그리지 않는다.
 * 끊기면 EventSource 가 알아서 다시 연결한다. 연결을 되찾은 직후에는 놓친 변경이 있을 수 있어 한 번 다시 읽는다.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    const source = new EventSource(MEMBER_EVENTS_URL);
    let opened   = false;

    source.addEventListener("refresh", () => router.refresh());
    source.addEventListener("ready", () => {
      if (opened) {
        router.refresh();
      }
      opened = true;
    });

    return () => source.close();
  }, [router]);

  return null;
}
