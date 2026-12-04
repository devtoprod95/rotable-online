import type { ReactNode } from "react";
import { PublicHeader } from "@/features/site/components/PublicHeader";

/** 로그인·회원가입 공통 틀. 모바일은 꽉 찬 한 칼럼, md 이상은 가운데 카드. */
export function AuthShell({
  title,
  subtitle,
  width = "md",
  showSignup = false,
  centered = false,
  children,
}: {
  title:       string;
  subtitle?:   string;
  width?:      "md" | "xl";
  showSignup?: boolean;
  centered?:   boolean;
  children:    ReactNode;
}) {
  const max     = width === "xl" ? "max-w-xl" : "max-w-md";
  const spacing = centered
    ? "login-viewport-center justify-center pt-6"
    : "pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:justify-center sm:py-10";

  return (
    <div className={`flex flex-col ${centered ? "min-h-dvh" : "flex-1"}`}>
      <PublicHeader showSignup={showSignup} />
      <main className={`relative mx-auto flex w-full flex-1 flex-col items-center px-4 ${spacing}`}>
        <div className={`flex w-full ${max} flex-col gap-6`}>
          <div className="flex flex-col gap-1 text-center">
            <h1 className="text-2xl font-extrabold text-zinc-900 sm:text-3xl">{title}</h1>
            {subtitle ? <p className="text-sm text-zinc-500 sm:text-base">{subtitle}</p> : null}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
