"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * 매칭 탭을 떠날 때 새 소개·나를 선택한 분을 확인한 것으로 표시하고, 하단 탭의 새 알림 표시를 지운다(화면에 아무것도 그리지 않는다).
 * 보는 동안에는 N 표시가 그대로 남고, 보는 중에 새로 도착한 것도 같이 확인 처리된다. 실패해도 화면에는 영향이 없다.
 */
export function MatchesSeenMarker() {
  const router = useRouter();

  useEffect(() => {
    return () => {
      void fetch("/api/member/matches/seen", { method: "POST", keepalive: true })
        .then(() => router.refresh())
        .catch(() => undefined);
    };
  }, [router]);

  return null;
}
