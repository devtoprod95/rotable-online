"use client";

import { useEffect } from "react";
import { setAppBadge } from "@/features/push/lib/push-client";

/**
 * 설치한 앱 아이콘의 숫자 배지를 화면의 새 알림 수와 맞춘다(화면에는 아무것도 그리지 않는다).
 * count 는 안 읽은 푸시 알림 수(받은 알림 목록. member_push_notifications · admin_push_notifications)다. 앱이 닫혀 있을 때는 서비스 워커가 푸시를 받으며 맞춘다(public/sw.js).
 */
export function AppBadgeSync({ count }: { count: number }) {
  useEffect(() => {
    void setAppBadge(count);
  }, [count]);

  return null;
}
