"use client";

import { useEffect } from "react";
import { TRAFFIC_PARAM } from "@/features/marketing/domain/traffic-source";

const VISITOR_KEY = "visitor-key";

/**
 * 홈 접속을 기록하는 보이지 않는 조각. 주소의 ?src= 값을 서버로 보낸다(경로 값 해석은 서버의 parseTrafficSource).
 * 같은 브라우저 세션에서 같은 경로는 한 번만 보낸다(새로고침으로 부풀지 않게).
 * 서버 렌더가 아니라 브라우저에서 보내므로 링크 미리보기·검색 봇이 세어지지 않는다. 실패해도 화면에는 아무 영향이 없다.
 */
export function TrackVisit() {
  useEffect(() => {
    try {
      const src         = new URLSearchParams(window.location.search).get(TRAFFIC_PARAM) ?? "";
      const sessionMark = `visit-sent:${src}`;
      if (sessionStorage.getItem(sessionMark) !== null) {
        return;
      }

      const key = localStorage.getItem(VISITOR_KEY) ?? crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, key);
      sessionStorage.setItem(sessionMark, "1");

      void fetch("/api/track/visit", {
        method:    "POST",
        headers:   { "Content-Type": "application/json" },
        body:      JSON.stringify({ src, key }),
        keepalive: true,
      }).catch(() => undefined);
    } catch {
      // 저장소를 막은 브라우저는 기록하지 않는다
    }
  }, []);

  return null;
}
