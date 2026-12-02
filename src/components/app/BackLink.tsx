"use client";

import { useRouter } from "next/navigation";

/**
 * 회원 화면의 뒤로가기 링크. 들어온 화면(홈·내 정보 등)으로 브라우저 기록을 따라 돌아간다.
 * 주소로 바로 열어 이전 화면이 없으면 fallbackHref 로 간다. (관리자 화면은 AdminBackButton)
 */
export function BackLink({ fallbackHref, label = "← 뒤로가기" }: { fallbackHref: string; label?: string }) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallbackHref))}
      className="text-center text-sm font-semibold text-brand-600"
    >
      {label}
    </button>
  );
}
