import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { SignupForm } from "@/features/auth/components/SignupForm";
import { LIMITS } from "@/features/member/domain/member-options";
import { toReapplyInitial } from "@/features/member/domain/member-profile-form";
import { PHOTO_KIND } from "@/features/member/domain/member-options";
import { findProfileForm, listPhotoIds } from "@/features/member/server/repository";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "다시 등록하기" };

/**
 * 승인이 거절된 회원이 기존 프로필·선호 조건을 불러와 보완하고 사진을 새로 올려 다시 등록하는 화면. 거절 상태가 아니면 홈으로 보낸다.
 * 회원 정보(쿠키·DB)가 필요한 부분만 Suspense 로 기다리고, 제목은 바로 그린다.
 */
export default function ReapplyPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">다시 등록하기</h1>
      <Suspense fallback={<LoadingMark />}>
        <ReapplyBody />
      </Suspense>
    </>
  );
}

async function ReapplyBody() {
  const member = await getCurrentMember();
  if (member === null || member.status !== MEMBER_STATUS.REJECTED) {
    redirect("/home");
  }

  const profile = await findProfileForm(member.id);
  const photos  = await listPhotoIds(member.id);
  if (profile === null) {
    redirect("/home");
  }

  // 이 계산은 getCurrentMember()(요청이 들어온 뒤)를 기다린 다음이라 날짜를 써도 된다.
  const initial = toReapplyInitial(profile, new Date().getFullYear(), LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX);

  return (
    <>
      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">운영진이 남긴 거절 사유</h2>
        <p className="mt-3 whitespace-pre-wrap break-words rounded-2xl bg-brand-50/60 p-4 text-sm leading-relaxed text-zinc-800">{member.rejectReason}</p>
        <Link href="/home" className="mt-3 inline-block text-sm font-semibold text-brand-600">
          ← 홈으로
        </Link>
      </section>

      <SignupForm
        mode="reapply"
        initial={initial}
        initialPhotos={{
          face:  photos.filter((p) => p.kind === PHOTO_KIND.FACE).map((p) => p.id),
          style: photos.filter((p) => p.kind === PHOTO_KIND.STYLE).map((p) => p.id),
          id:    photos.filter((p) => p.kind === PHOTO_KIND.ID).map((p) => p.id),
          job:   photos.filter((p) => p.kind === PHOTO_KIND.JOB).map((p) => p.id),
        }}
      />
    </>
  );
}
