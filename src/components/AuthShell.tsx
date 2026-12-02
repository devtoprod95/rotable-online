import type { ReactNode } from "react";
import { BackButton } from "@/components/BackButton";
import { Brand } from "@/components/Brand";

/** 로그인·회원가입 공통 틀. 모바일은 꽉 찬 한 칼럼, md 이상은 가운데 카드. */
export function AuthShell({
  title,
  subtitle,
  width = "md",
  children,
}: {
  title:     string;
  subtitle?: string;
  width?:    "md" | "xl";
  children:  ReactNode;
}) {
  const max = width === "xl" ? "max-w-xl" : "max-w-md";

  return (
    <>
      {/* 뒤로가기와 로고가 한 줄로 고정되어 스크롤을 따라온다. */}
      <header className="sticky top-0 z-30 rounded-b-3xl border-b-2 border-brand-200 bg-white/95 shadow-[0_4px_16px_-6px_rgba(255,45,138,0.25)] backdrop-blur">
        <div className={`mx-auto app-header-bar grid w-full ${max} grid-cols-[1fr_auto_1fr] items-center px-3`}>
          <div className="justify-self-start">
            <BackButton />
          </div>
          <Brand size={36} compact />
          <span aria-hidden="true" />
        </div>
      </header>
      <main className="relative mx-auto flex w-full flex-1 flex-col items-center px-4 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:justify-center sm:py-10">
        <div className={`flex w-full ${max} flex-col gap-6`}>
          <div className="flex flex-col gap-1 text-center">
            <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">{title}</h1>
            {subtitle ? <p className="text-sm text-zinc-500 sm:text-base">{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
    </>
  );
}
