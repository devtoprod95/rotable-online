import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { ProfileTextsForm } from "@/features/member/components/ProfileTextsForm";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { findProfileForm } from "@/features/member/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "소개 글 수정" };

/** 소개 세 문항(성격 및 연애관 · 매력포인트 · 만나고 싶은 분)만 고치는 화면. 심사 대기·승인 완료 회원만 쓴다. */
export default function MyIntroPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">소개 글 수정</h1>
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

  return <ProfileTextsForm initial={{ personality: profile.personality, charm: profile.charm, idealType: profile.idealType }} />;
}
