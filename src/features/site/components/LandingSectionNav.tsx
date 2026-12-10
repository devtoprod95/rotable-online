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

  // 보고 있는 항목이 목차 줄 밖에 있으면 가로로 밀어 보이게 한다(목차가 두 번째 줄로 내려가 옆으로 넘기는 폭에서만 움직인다).
  useEffect(() => {
    const nav  = navRef.current;
    const link = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !link || nav.scrollWidth <= nav.clientWidth) {
      return;
    }
    const left  = link.offsetLeft - nav.offsetLeft;
    const right = left + link.offsetWidth;
    if (left < nav.scrollLeft || right > nav.scrollLeft + nav.clientWidth) {
      nav.scrollTo({ left: left - (nav.clientWidth - link.offsetWidth) / 2, behavior: "smooth" });
    }
  }, [activeId]);

  // xl 미만(모바일·태블릿·작은 노트북): 로고 아래 한 줄. 항목마다 글자 폭만큼 칸을 두고, 넘치면 옆으로 밀어 본다(글자가 겹치지 않게).
  // xl 이상: 로고와 버튼 사이 가운데에 한 줄로 둔다.
  return (
    <nav ref={navRef} aria-label="서비스 목차" className="col-span-2 -mx-4 flex gap-1 overflow-x-auto border-t border-brand-100 px-3 [scrollbar-width:none] sm:-mx-8 sm:px-7 [&::-webkit-scrollbar]:hidden xl:col-span-1 xl:col-start-2 xl:row-start-1 xl:mx-0 xl:justify-center xl:gap-2 xl:overflow-visible xl:border-t-0 xl:px-0">
      {sections.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          aria-current={activeId === id ? "location" : undefined}
          className="flex min-h-11 shrink-0 items-center justify-center rounded-xl px-2.5 text-center text-[13px] font-semibold sm:text-sm whitespace-nowrap text-zinc-600 decoration-brand-500 decoration-2 underline-offset-8 transition-colors hover:text-brand-700 focus-visible:outline-brand-700 aria-[current=location]:text-brand-700 aria-[current=location]:underline xl:px-2.5"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
