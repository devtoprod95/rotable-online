import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { BackLink } from "@/shared/components/BackLink";
import { IntroProfileView } from "@/features/introduction/components/IntroProfileView";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { VISIBILITY_PATH } from "@/features/member/domain/profile-visibility";
import { getMyProfilePreview } from "@/features/introduction/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "내 프로필 미리보기" };

/** 내 프로필 미리보기. 소개받은 분에게 보이는 화면과 같다(비공개로 정한 항목은 빠진다). 심사 대기·승인된 회원만 쓴다. */
export default function ProfilePreviewPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">내 프로필 미리보기</h1>
      <Suspense fallback={<LoadingMark />}>
        <Body />
      </Suspense>
      <BackLink fallbackHref="/me" />
    </>
  );
}

async function Body() {
  await connection(); // 올해(new Date)를 쓰므로 요청이 들어온 뒤에 계산한다
  const member = await getCurrentMember();
  if (member === null || (member.status !== MEMBER_STATUS.PENDING && member.status !== MEMBER_STATUS.ACTIVE)) {
    redirect("/me");
  }

  const profile = await getMyProfilePreview(member.id);

  return (
    <>
      <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold leading-relaxed text-brand-700">
        소개받은 분에게 보이는 내 프로필이에요. 비공개로 정한 항목은 보이지 않아요.
      </p>
      {profile === null ? (
        <p className="card-soft rounded-3xl bg-white p-5 text-center text-sm text-zinc-500">프로필을 불러오지 못했어요.</p>
      ) : (
        <section className="card-soft rounded-3xl bg-white p-4">
          <IntroProfileView profile={profile} year={new Date().getFullYear()} />
        </section>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Link href="/me/photos" className="rounded-2xl border border-brand-300 bg-white px-4 py-3 text-center text-sm font-bold text-brand-600">프로필 사진 수정</Link>
        <Link href={VISIBILITY_PATH} className="rounded-2xl border border-brand-300 bg-white px-4 py-3 text-center text-sm font-bold text-brand-600">프로필 공개 설정</Link>
      </div>
    </>
  );
}
