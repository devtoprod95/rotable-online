import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { PreferencesForm } from "@/features/member/components/PreferencesForm";
import { PREF_SAVE_DAYS } from "@/features/introduction/domain/introduction-rules";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { toReapplyInitial } from "@/features/member/domain/member-profile-form";
import { findProfileForm } from "@/features/member/server/repository";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { getMemberSuspensionPolicy } from "@/features/introduction/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "선호 조건" };

/**
 * 선호 조건 한 화면: 선호 조건 정하기(심사 대기·승인 회원) + 바로 아래 선호 조건 고르기(승인 완료 회원)를 저장 한 번으로.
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

  const [profile, pick, policy] = await Promise.all([
    findProfileForm(member.id),
    member.status === MEMBER_STATUS.ACTIVE ? getPrefPickState(member.id) : Promise.resolve(null),
    getMemberSuspensionPolicy(),
  ]);
  if (profile === null) {
    redirect("/me");
  }

  // getCurrentMember()(요청이 들어온 뒤)를 기다린 다음이라 날짜를 써도 된다.
  const initial = toReapplyInitial(profile, new Date().getFullYear());

  // 선호 조건 칸은 승인 완료 회원만. 개수는 회원이 가진 개수(지급에서 계산). 후보는 화면이 입력에서 바로 계산한다.
  const pickInfo = pick !== null && pick.base > 0 ? { paid: pick.paid, limit: pick.limit, held: pick.base, picks: pick.picks } : null;

  return (
    <>
      {pick !== null && pick.paid && !pick.saved ? (
        <div className="rounded-3xl border-2 border-brand-400 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(255,45,138,0.45)]">
          <span className="inline-block rounded-full bg-brand-500 px-3 py-1 text-xs font-extrabold text-white">💌 소개 시작까지 한 단계</span>
          <p className="mt-2 text-base font-extrabold text-zinc-900">선호 조건을 저장하면 소개가 시작돼요</p>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">아래에서 꼭 지키고 싶은 조건을 골라 저장해 주세요. 없으면 고르지 않고 저장해도 돼요.{policy.pref ? ` 소개권을 받은 뒤 ${PREF_SAVE_DAYS}일 안에 저장하지 않으면 이용이 정지돼요.` : null}</p>
        </div>
      ) : null}
      <PreferencesForm initial={initial} pick={pickInfo} />
    </>
  );
}
