"use client";

import Image from "next/image";
import Link from "next/link";
import { LogoutConfirm } from "@/features/auth/components/LogoutConfirm";
import { GENDER_TONE } from "@/features/member/components/gender-tone";
import type { Gender } from "@/features/member/domain/member-options";
import { KAKAO_SUPPORT_URL } from "@/features/site/domain/site";
import { MEMBER_PUSH_LIST_PATH } from "@/features/push/domain/push-inbox";

/** 헤더 오른쪽. [카카오톡] 은 1:1 문의 오픈채팅(새 창), [사진 + 이름] 을 누르면 내 정보, 종 아이콘은 받은 알림(안 읽은 수 표시), 문 아이콘을 누르면 로그아웃 확인 모달. 메뉴를 열 필요 없이 모두 바로 보인다. */
export function HeaderActions({
  name,
  gender,
  facePhotoId,
  unread,
}: {
  name:        string;
  gender:      Gender;
  facePhotoId: number | null;
  unread:      number;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <a
        href={KAKAO_SUPPORT_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="카카오톡 1:1 문의 (새 창)"
        title="카카오톡 1:1 문의"
        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-yellow-300 bg-[#FEE500] transition hover:brightness-95 active:brightness-90"
      >
        <Image src="/images/kakaotalk.svg" alt="" width={34} height={35} className="h-auto w-5" unoptimized />
      </a>
      <Link
        href="/me"
        aria-label="내 정보"
        className={`flex max-w-32 items-center gap-1.5 rounded-full border py-1 pr-3 pl-1 text-xs max-[430px]:pr-1 font-bold ${GENDER_TONE[gender].pill}`}
      >
        <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/80 text-[13px] font-extrabold">
          {facePhotoId !== null ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/api/photos/${facePhotoId}?w=96`} alt="" className="size-full object-cover" />
          ) : (
            name.slice(0, 1)
          )}
        </span>
        <span className="truncate max-[430px]:hidden">{name}</span>
      </Link>
      <Link
        href={MEMBER_PUSH_LIST_PATH}
        aria-label={unread > 0 ? `받은 알림 (안 읽은 알림 ${unread}개)` : "받은 알림"}
        title="받은 알림"
        className="relative flex size-9 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:bg-zinc-50 active:bg-zinc-100"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-extrabold leading-4 text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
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
