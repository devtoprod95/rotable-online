import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { VisibilityForm } from "@/features/member/components/VisibilityForm";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { findPublicFields } from "@/features/member/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "프로필 공개 설정" };

/** 내 정보의 프로필 공개 설정. 심사 대기·승인된 회원만 쓴다(승인 거절된 회원은 다시 등록할 때 고른다). */
export default function VisibilityPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">프로필 공개 설정</h1>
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

  const fields = await findPublicFields(member.id);
  if (fields === null) {
    redirect("/me");
  }

  return <VisibilityForm initial={fields} />;
}
