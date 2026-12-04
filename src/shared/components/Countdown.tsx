"use client";

import { useEffect, useState } from "react";

/** 남은 시간 문구(예: 1일 23시간 59분 59초). 지났으면 "곧". */
function leftText(deadline: number, now: number): string {
  const total = Math.floor((deadline - now) / 1000);
  if (total <= 0) {
    return "곧";
  }

  const days  = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3600);
  const mins  = Math.floor((total % 3600) / 60);
  const secs  = total % 60;

  return `${days > 0 ? `${days}일 ` : ""}${hours}시간 ${mins}분 ${secs}초`;
}

/**
 * 기한까지 남은 시간을 1초마다 줄여 보여 준다. deadline 은 ISO 문자열이다.
 * 서버가 그린 첫 화면(initialNow 기준)과 브라우저의 첫 화면이 같도록, 첫 그림은 서버 시각으로 그리고 그 뒤부터 브라우저 시계로 센다.
 */
export function Countdown({ deadline, initialNow }: { deadline: string; initialNow: string }) {
  const end           = new Date(deadline).getTime();
  const [now, setNow] = useState(() => new Date(initialNow).getTime());

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id   = window.setInterval(tick, 1000);

    tick();

    return () => window.clearInterval(id);
  }, []);

  return <span className="tabular-nums">{leftText(end, now)}</span>;
}
