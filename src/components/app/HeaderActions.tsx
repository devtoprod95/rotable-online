"use client";

import Link from "next/link";
import { LogoutConfirm } from "@/components/app/LogoutConfirm";
import type { Gender } from "@/domain/member-options";

/** 남/여에 따라 색을 달리한다. (rotable 앱 헤더의 이름 버튼과 같은 색) */
const TONE: Record<Gender, string> = {
  F: "border-rose-200 bg-rose-50 text-rose-600",
  M: "border-sky-200 bg-sky-50 text-sky-600",
};

/** 헤더 오른쪽. [사진 + 이름] 을 누르면 내 정보, 옆의 문 아이콘을 누르면 로그아웃 확인 모달. 메뉴를 열 필요 없이 둘 다 바로 보인다. */
export function HeaderActions({
  name,
  gender,
  facePhotoId,
}: {
  name:        string;
  gender:      Gender;
  facePhotoId: number | null;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Link
        href="/me"
        aria-label="내 정보"
        className={`flex max-w-32 items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-xs font-bold ${TONE[gender]}`}
      >
        <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/80 text-[13px] font-extrabold">
          {facePhotoId !== null ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/photos/${facePhotoId}`} alt="" className="size-full object-cover" />
          ) : (
            name.slice(0, 1)
          )}
        </span>
        <span className="truncate">{name}</span>
      </Link>
      <LogoutConfirm>
        {(openLogout) => (
          <button
            type="button"
            onClick={openLogout}
            aria-label="로그아웃"
            title="로그아웃"
            className="flex size-9 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:bg-zinc-50 active:bg-zinc-100"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="m16 17 5-5-5-5" />
              <path d="M21 12H9" />
            </svg>
          </button>
        )}
      </LogoutConfirm>
    </div>
  );
}
