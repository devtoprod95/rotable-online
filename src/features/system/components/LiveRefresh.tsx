"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { MEMBER_EVENT, MEMBER_EVENTS_URL } from "@/features/system/domain/realtime";
import { MEMBER_NOTICE_EVENT } from "@/features/push/domain/push-inbox";

/**
 * 서버가 알리면 화면을 새로고침 없이 다시 읽는다(SSE). 화면에는 아무것도 그리지 않는다.
 * 끊기면 EventSource 가 알아서 다시 연결한다. 연결을 되찾은 직후에는 놓친 변경이 있을 수 있어 한 번 다시 읽는다.
 */
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    const source = new EventSource(MEMBER_EVENTS_URL);
    let opened   = false;

    source.addEventListener("refresh", (event) => {
      router.refresh();
      // 새 알림이 생겼다는 신호면 알림 카드(PushToast)에도 알린다. 이벤트에 알림 내용을 싣지 않고 카드가 서버에서 읽는다.
      if ((event as MessageEvent).data === MEMBER_EVENT.NOTICE) {
        window.dispatchEvent(new Event(MEMBER_NOTICE_EVENT));
      }
    });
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
