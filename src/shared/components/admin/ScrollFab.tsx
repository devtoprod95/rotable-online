"use client";

import { useEffect, useState } from "react";

/**
 * 맨 위·맨 아래로 이동하는 작은 플로팅 버튼(PC·모바일 공통).
 * 맨 위에서는 아래 버튼만, 맨 아래에서는 위 버튼만, 중간에서는 둘 다 보인다. 스크롤은 window 기준이다.
 */
export function ScrollFab() {
  const [pos, setPos] = useState({ top: true, bottom: false });

  useEffect(() => {
    const update = () => {
      const y   = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;

      setPos({ top: y < 120, bottom: max - y < 120 });
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  const go = (top: boolean) => window.scrollTo({ top: top ? 0 : document.documentElement.scrollHeight, behavior: "smooth" });

  return (
    <div className="adm-fab">
      {pos.top ? null : (
        <button type="button" className="adm-fab-btn" aria-label="맨 위로" onClick={() => go(true)}>
          <i className="ti ti-chevron-up" aria-hidden="true" />
        </button>
      )}
      {pos.bottom ? null : (
        <button type="button" className="adm-fab-btn" aria-label="맨 아래로" onClick={() => go(false)}>
          <i className="ti ti-chevron-down" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
