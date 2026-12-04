"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** 화면을 일정 간격으로 다시 읽는다(서버 컴포넌트를 새로 그린다). 탭이 숨겨져 있으면 쉰다. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router              = useRouter();
  const [paused, setPaused]   = useState(false);

  useEffect(() => {
    if (paused) {
      return;
    }

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, seconds * 1000);

    return () => clearInterval(timer);
  }, [paused, seconds, router]);

  return (
    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setPaused((p) => !p)}>
      <i className={`ti ti-${paused ? "player-play" : "player-pause"} me-1`} />
      {paused ? "자동 갱신 켜기" : `${seconds}초마다 자동 갱신`}
    </button>
  );
}
