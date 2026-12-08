"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * 회원 앱에서 다른 화면으로 옮기면 맨 위에서 보여 준다. 링크·저장 후 이동·뒤로가기(BackLink, 브라우저 뒤로가기) 모두 같다.
 * 같은 레이아웃 안에서 옮기면 Next 가 스크롤을 올려 주지 않는 경우가 있어(예: 소개 글 수정 → 내 정보) 직접 올린다.
 * 뒤로가기는 Next/브라우저가 이전 위치를 복원할 수 있어, 복원 뒤에 한 번 더 올린다.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    window.scrollTo(0, 0);
    const frame = requestAnimationFrame(() => window.scrollTo(0, 0));

    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
