import Link from "next/link";
import { Brand } from "@/shared/components/Brand";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";
import { LandingSectionNav } from "@/features/site/components/LandingSectionNav";

export function PublicHeader({ sections, showSignup = false }: {
  sections?:   { id: string; label: string }[];
  showSignup?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-brand-100 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className={`mx-auto grid w-full max-w-6xl grid-cols-[1fr_auto] items-center gap-x-2 px-4 sm:gap-x-3 sm:px-8${sections ? " md:grid-cols-[auto_1fr_auto]" : ""}`}>
        <Brand size={40} compact />
        {sections ? <LandingSectionNav sections={sections} /> : null}
        <div className={`col-start-2 row-start-1 flex min-h-[var(--public-header-row-h)] items-center gap-1.5 sm:gap-2${sections ? " md:col-start-3" : ""}`}>
          <KakaoSupportButton compact outline />
          <Link
            href={showSignup ? "/signup" : "/login"}
            className="inline-flex min-h-11 items-center rounded-2xl border border-brand-200 bg-white px-2.5 text-sm font-bold whitespace-nowrap text-brand-700 hover:bg-brand-50 focus-visible:outline-brand-700 sm:px-4"
          >
            {showSignup ? "회원가입" : "로그인"}
          </Link>
        </div>
      </div>
    </header>
  );
}
