import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { PreferencesForm } from "@/features/member/components/PreferencesForm";
import { LIMITS, MEMBER_STATUS } from "@/features/member/domain/member-options";
import { toReapplyInitial } from "@/features/member/domain/member-profile-form";
import { findProfileForm } from "@/features/member/server/repository";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "선호 조건" };

/**
 * 선호 조건 한 화면: 선호 조건 정하기(심사 대기·승인 회원) + 바로 아래 중요 조건 고르기(승인 완료 회원)를 저장 한 번으로.
 * 승인 거절된 회원은 홈에서 다시 등록한다. 예전 /picks 는 이 화면의 #picks 로 넘어온다.
 */
export default function MyPreferencesPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">선호 조건</h1>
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

  const [profile, pick] = await Promise.all([
    findProfileForm(member.id),
    member.status === MEMBER_STATUS.ACTIVE ? getPrefPickState(member.id) : Promise.resolve(null),
  ]);
  if (profile === null) {
    redirect("/me");
  }

  // getCurrentMember()(요청이 들어온 뒤)를 기다린 다음이라 날짜를 써도 된다.
  const initial = toReapplyInitial(profile, new Date().getFullYear(), LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX);

  // 중요 조건 칸은 승인 완료 회원만(운영진이 기본 개수를 정한 뒤). 후보는 화면이 입력에서 바로 계산한다.
  const pickInfo = pick !== null && pick.base > 0 ? { paid: pick.paid, limit: pick.limit, picks: pick.picks } : null;

  return <PreferencesForm initial={initial} pick={pickInfo} />;
}
