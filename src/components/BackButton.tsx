"use client";

import { useRouter } from "next/navigation";

/** 이전 화면으로 돌아간다. 이전 기록이 없으면(주소로 바로 들어온 경우) 홈으로 간다. */
export function BackButton() {
  const router = useRouter();

  function onClick() {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="뒤로"
      className="flex size-10 items-center justify-center rounded-full text-zinc-700 transition hover:bg-brand-50 active:bg-brand-100"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 18-6-6 6-6" />
      </svg>
    </button>
  );
}
