"use client";

import { useEffect } from "react";
import { setAppBadge } from "@/features/push/lib/push-client";

/**
 * 설치한 앱 아이콘의 숫자 배지를 화면의 새 알림 수와 맞춘다(화면에는 아무것도 그리지 않는다).
 * count 는 하단 매칭 탭의 새 알림 표시와 같은 값(countNewMatches)이다. 앱이 닫혀 있을 때는 서비스 워커가 푸시를 받으며 맞춘다(public/sw.js).
 */
export function AppBadgeSync({ count }: { count: number }) {
  useEffect(() => {
    void setAppBadge(count);
  }, [count]);

  return null;
}
