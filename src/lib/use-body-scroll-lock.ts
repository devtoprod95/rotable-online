"use client";

import { useEffect } from "react";

/**
 * 모달이 열려 있는 동안 배경 스크롤을 잠근다. (rotable useBodyScrollLock 과 같은 방식)
 * 모바일 Chrome 은 overflow:hidden 만으로 막히지 않아 body 를 position:fixed 로 고정했다가, 해제할 때 원래 위치로 돌린다.
 */
export function useBodyScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) {
      return;
    }

    const scrollY = window.scrollY;
    const html    = document.documentElement;
    const body    = document.body;
    const prev    = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop:      body.style.top,
      bodyWidth:    body.style.width,
    };

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top      = `-${scrollY}px`;
    body.style.width    = "100%";

    return () => {
      html.style.overflow = prev.htmlOverflow;
      body.style.overflow = prev.bodyOverflow;
      body.style.position = prev.bodyPosition;
      body.style.top      = prev.bodyTop;
      body.style.width    = prev.bodyWidth;
      window.scrollTo(0, scrollY);
    };
  }, [active]);
}
