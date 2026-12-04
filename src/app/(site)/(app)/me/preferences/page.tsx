import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { PreferencesForm } from "@/features/member/components/PreferencesForm";
import { LIMITS, MEMBER_STATUS } from "@/features/member/domain/member-options";
import { toReapplyInitial } from "@/features/member/domain/member-profile-form";
import { findProfileForm } from "@/features/member/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "선호 조건 수정" };

/** 내 정보의 선호 조건 수정. 심사 대기·승인된 회원만 쓴다(승인 거절된 회원은 홈에서 다시 등록한다). */
export default function MyPreferencesPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">선호 조건 수정</h1>
      <Suspense fallback={<LoadingMark />}>
        <Body />
      </Suspense>
      <Link href="/me" className="text-center text-sm font-semibold text-brand-600">
        ← 내 정보로
      </Link>
    </>
  );
}

async function Body() {
  const member = await getCurrentMember();
  if (member === null || (member.status !== MEMBER_STATUS.PENDING && member.status !== MEMBER_STATUS.ACTIVE)) {
    redirect("/me");
  }

  const profile = await findProfileForm(member.id);
  if (profile === null) {
    redirect("/me");
  }

  // getCurrentMember()(요청이 들어온 뒤)를 기다린 다음이라 날짜를 써도 된다.
  const initial = toReapplyInitial(profile, new Date().getFullYear(), LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX);

  return <PreferencesForm initial={initial} />;
}
