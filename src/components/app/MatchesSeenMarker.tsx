"use client";

import { useEffect } from "react";

/** 매칭 탭이 열리면 새 소개·나를 선택한 분을 확인한 것으로 표시한다(화면에 아무것도 그리지 않는다). 실패해도 화면에는 영향이 없다. */
export function MatchesSeenMarker() {
  useEffect(() => {
    void fetch("/api/member/matches/seen", { method: "POST" }).catch(() => undefined);
  }, []);

  return null;
}
