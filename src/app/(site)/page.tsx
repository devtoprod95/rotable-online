import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/Brand";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form-ui";
import { getCurrentMember } from "@/server/services/session";

// 첫 화면만 대표 주소(canonical)로 지정한다. 나머지 화면의 canonical 은 자기 주소다.
export const metadata: Metadata = { alternates: { canonical: "/" }, openGraph: { url: "/" } };

const STEPS = [
  { title: "프로필 작성",     body: "사진과 선호 조건을 알려 주세요." },
  { title: "소개 받기",       body: "조건에 맞는 이성을 직접 골라 소개해 드려요." },
  { title: "서로 매칭 희망이면 만남", body: "두 분 모두 마음이 맞으면 서로 연락처를 공개해 드려요." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:justify-center lg:gap-14 lg:py-12">
      <div className="flex flex-col items-center gap-8 lg:flex-row lg:items-center lg:gap-16">
        <header className="flex flex-1 flex-col items-center gap-5 text-center lg:items-start lg:text-left">
          <div className="lg:hidden">
            <Brand />
          </div>
          <Image
            src="/rotable-logo.png"
            alt="Rotable Online"
            width={320}
            height={320}
            priority
            className="hidden size-60 drop-shadow-xl lg:block xl:size-72"
          />
          <h1 className="text-3xl font-extrabold leading-tight text-zinc-900 sm:text-4xl lg:text-5xl">
            내가 원하는 순서대로,
            <br />
            <span className="text-brand-500">설레는 만남</span>
          </h1>
          <p className="max-w-md text-base text-zinc-600 sm:text-lg">
            중요하게 생각하는 순서에 맞춰 이성을 소개받고, 서로 마음이 맞으면 만나요.
          </p>
        </header>

        <div className="w-full max-w-md lg:w-96">
          {/* 세션은 요청 시점에 읽으므로 Suspense 안에서 렌더링한다. */}
          <Suspense fallback={<div className="card-soft h-48 rounded-3xl bg-white" />}>
            <MemberPanel />
          </Suspense>
        </div>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="card-soft flex items-start gap-3 rounded-3xl bg-white p-5 sm:flex-col">
            <span className="btn-jelly flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white">
              {index + 1}
            </span>
            <div>
              <p className="font-bold text-zinc-900">{step.title}</p>
              <p className="mt-1 text-sm text-zinc-500">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}

async function MemberPanel() {
  const member = await getCurrentMember();

  // 로그인한 회원은 앱 홈으로 보낸다.
  if (member !== null) {
    redirect("/home");
  }

  return (
    <div className="card-soft flex flex-col gap-3 rounded-3xl bg-white p-5 sm:p-6">
      <p className="text-center text-sm text-zinc-500">휴대폰 번호로 간단하게 시작해요</p>
      <Link href="/signup" className={`${primaryButtonClass} text-center`}>
        회원가입
      </Link>
      <Link href="/login" className={secondaryButtonClass}>
        로그인
      </Link>
    </div>
  );
}
