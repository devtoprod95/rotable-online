"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, type NavIcon } from "@/features/site/components/nav-items";

const ICON_PATHS: Record<NavIcon, string> = {
  home:    "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  heart:   "M12 20.5s-8-4.6-8-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8 2.7c0 5.6-8 10.2-8 10.2z",
  receipt: "M6 3h12a1 1 0 0 1 1 1v17l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1zm3 5h6m-6 4h6m-6 4h3",
  user:    "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0z",
};

function Icon({ name, active }: { name: NavIcon; active: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill={active ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

/** 하단 탭(sticky). matchesUrgent = 정지 예정이라 매칭에서 답할 일이 있음(새 알림이 없어도 매칭 탭에 점을 켠다). 모양은 rotable 앱(AppLayout)의 하단 nav 와 같다: 위쪽 둥근 모서리, 위 테두리 2px, 활성 탭 점 표시. */
export function AppNav({ matchesNew = 0, matchesUrgent = false }: { matchesNew?: number; matchesUrgent?: boolean }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="주 메뉴"
      className="sticky bottom-0 z-30 flex items-stretch justify-around rounded-t-3xl border-t-2 border-brand-200 bg-white px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_-6px_rgba(255,45,138,0.25)]"
    >
      {NAV_ITEMS.map((item) => {
        const active   = isActive(item.section);
        const showDot  = item.section === "/matches" && (matchesNew > 0 || matchesUrgent) && !active; // 매칭 탭을 보고 있을 때는 표시하지 않는다

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={
              "relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] transition " +
              (active ? "font-extrabold text-brand-600" : "font-semibold text-zinc-400 hover:text-brand-400")
            }
          >
            <span className="relative flex h-6 w-6 items-center justify-center">
              <Icon name={item.icon} active={active} />
              {showDot ? <span aria-label="새 알림" className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-500" /> : null}
            </span>
            <span>{item.label}</span>
            <span className={"h-1 w-1 rounded-full transition " + (active ? "bg-brand-600" : "bg-transparent")} />
          </Link>
        );
      })}
    </nav>
  );
}
