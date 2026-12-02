import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/LogoutButton";
import { MEMBER_STATUS } from "@/domain/member-options";
import { getCurrentMember } from "@/server/services/session";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">ROTABLE ONLINE</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          내가 중요하게 생각하는 순서대로 이성을 소개받고, 서로 마음이 맞으면 만나요.
        </p>
      </header>
      {/* 세션은 요청 시점에 읽으므로 Suspense 안에서 렌더링한다. */}
      <Suspense fallback={<div className="h-24" />}>
        <MemberPanel />
      </Suspense>
    </main>
  );
}

async function MemberPanel() {
  const member = await getCurrentMember();

  if (member === null) {
    return (
      <div className="flex flex-col gap-3">
        <Link href="/login" className="rounded-xl bg-rose-500 px-4 py-3.5 text-center font-semibold text-white">
          로그인
        </Link>
        <Link href="/signup" className="rounded-xl border border-zinc-300 px-4 py-3.5 text-center font-semibold text-zinc-800 dark:border-zinc-700 dark:text-zinc-100">
          회원가입
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-900">
      <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">{member.name}님, 환영합니다.</p>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {member.status === MEMBER_STATUS.PENDING
          ? "가입 정보를 검토하고 있어요. 확인이 끝나면 소개를 시작해 드릴게요."
          : "소개가 준비되면 알려 드릴게요."}
      </p>
      <LogoutButton />
    </div>
  );
}
