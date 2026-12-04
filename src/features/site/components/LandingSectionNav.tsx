"use client";

import { useEffect, useRef, useState } from "react";

export function LandingSectionNav({ sections }: { sections: { id: string; label: string }[] }) {
  const navRef                 = useRef<HTMLElement>(null);
  const [activeId, setActiveId] = useState<string>();

  useEffect(() => {
    const header  = navRef.current?.closest("header");
    const targets = sections.map(({ id }) => document.getElementById(id)).filter((element) => element !== null).reverse();

    if (!header || !targets.length) {
      return;
    }

    let frame = 0;

    const updateActiveSection = () => {
      frame = 0;

      const headerBottom = header.getBoundingClientRect().bottom;
      const scrollMargin = Number.parseFloat(window.getComputedStyle(targets[0]).scrollMarginTop) || 0;
      const line         = Math.max(headerBottom, scrollMargin) + 2;
      const atPageEnd    = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight;
      const current      = atPageEnd ? targets[0] : targets.find((section) => section.getBoundingClientRect().top <= line);

      setActiveId(current?.id);
    };

    function scheduleUpdate() {
      if (!frame) {
        frame = window.requestAnimationFrame(updateActiveSection);
      }
    }

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("hashchange", scheduleUpdate);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("hashchange", scheduleUpdate);
    };
  }, [sections]);

  // 모바일: 항목 수만큼 한 줄로 같은 폭 칸을 나눈다(줄바꿈 없음). 아주 좁은 화면에서 칸이 모자라면 줄바꿈 대신 옆으로 밀어 볼 수 있다.
  return (
    <nav ref={navRef} aria-label="서비스 목차" className="col-span-2 grid auto-cols-fr grid-flow-col max-md:overflow-x-auto max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden border-t border-brand-100 md:col-span-1 md:col-start-2 md:row-start-1 md:flex md:justify-center md:gap-3 md:border-t-0 lg:gap-6">
      {sections.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={activeId === id ? "location" : undefined}
          className="flex min-h-11 items-center justify-center rounded-xl px-0.5 text-center text-[13px] font-semibold sm:text-sm whitespace-nowrap text-zinc-600 decoration-brand-500 decoration-2 underline-offset-8 transition-colors hover:text-brand-700 focus-visible:outline-brand-700 aria-[current=location]:text-brand-700 aria-[current=location]:underline md:px-3"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
