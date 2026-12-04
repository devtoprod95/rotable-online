"use client";

import { useRouter } from "next/navigation";

/**
 * 뒤로가기 버튼. 목록에서 걸어 둔 검색 조건·쪽이 그대로 남도록 브라우저의 이전 화면으로 돌아간다.
 * 이 화면을 주소로 바로 열어 이전 화면이 없으면 fallbackHref(목록)로 간다. 상세·폼 화면의 저장 버튼 옆에 항상 둔다.
 */
export function AdminBackButton({ fallbackHref, label = "뒤로가기" }: { fallbackHref: string; label?: string }) {
  const router = useRouter();

  return (
    <button
      type="button"
      className="btn"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallbackHref))}
    >
      <i className="ti ti-arrow-left me-1" />
      {label}
    </button>
  );
}
