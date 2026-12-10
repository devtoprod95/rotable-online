"use client";

import { useEffect, useState } from "react";

/**
 * 메인 화면의 맨 위·맨 아래 이동 플로팅 버튼. 관리자 ScrollFab 과 같은 동작·모양(브랜드 핑크 원, 흰 화살표, 40px)이다.
 * 맨 위에서는 아래 버튼만, 맨 아래에서는 위 버튼만, 중간에서는 둘 다 보인다. 모바일은 하단 고정 버튼(로그인·회원가입) 위에 둔다.
 */
export function ScrollJumpButtons() {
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

  const go     = (top: boolean) => window.scrollTo({ top: top ? 0 : document.documentElement.scrollHeight, behavior: "smooth" });
  const button = "grid size-10 place-items-center rounded-full bg-brand-500 text-white shadow-[0_0.25rem_0.75rem_rgba(15,23,42,0.25)] transition hover:brightness-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";
  const arrow  = (up: boolean) => (
    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={up ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} />
    </svg>
  );

  return (
    <div className="fixed right-3.5 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 md:bottom-[calc(1rem+env(safe-area-inset-bottom))]">
      {pos.top ? null : <button type="button" className={button} aria-label="맨 위로" onClick={() => go(true)}>{arrow(true)}</button>}
      {pos.bottom ? null : <button type="button" className={button} aria-label="맨 아래로" onClick={() => go(false)}>{arrow(false)}</button>}
    </div>
  );
}
