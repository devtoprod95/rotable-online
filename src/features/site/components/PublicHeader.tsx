import Link from "next/link";
import { Brand } from "@/shared/components/Brand";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";
import { LandingSectionNav } from "@/features/site/components/LandingSectionNav";
import { MemberAware } from "@/features/site/components/MemberAware";

const headerLinkClass = "inline-flex min-h-11 items-center rounded-2xl border border-brand-200 bg-white px-2.5 text-sm font-bold whitespace-nowrap text-brand-700 hover:bg-brand-50 focus-visible:outline-brand-700 sm:px-4";

export function PublicHeader({ sections, showSignup = false }: {
  sections?:   { id: string; label: string }[];
  showSignup?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-brand-100 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className={`mx-auto grid w-full max-w-6xl grid-cols-[1fr_auto] items-center gap-x-2 px-4 sm:gap-x-3 sm:px-8${sections ? " xl:grid-cols-[auto_1fr_auto]" : ""}`}>
        <Brand size={40} compact />
        {sections ? <LandingSectionNav sections={sections} /> : null}
        <div className={`col-start-2 row-start-1 flex min-h-[var(--public-header-row-h)] items-center gap-1.5 sm:gap-2${sections ? " xl:col-start-3" : ""}`}>
          <KakaoSupportButton compact outline />
          <MemberAware
            member={<Link href="/home" className={headerLinkClass}>앱으로</Link>}
            guest={<Link href={showSignup ? "/signup" : "/login"} className={headerLinkClass}>{showSignup ? "회원가입" : "로그인"}</Link>}
          />
        </div>
      </div>
    </header>
  );
}
