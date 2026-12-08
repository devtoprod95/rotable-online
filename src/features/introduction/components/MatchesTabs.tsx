"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

export interface MatchesTab {
  href:   string;
  label:  string;
  count:  number;
  hasNew: boolean; // 아직 확인하지 않은 항목이 있음(N 표시)
  urgent?: boolean; // 정지 예정이라 이 탭에서 답해야 함(SUSPENSION_INFO 의 href). 새 항목이 없어도 점을 켠다
}

/** 탭 안쪽. Link 의 자식이어야 이동 중(pending) 여부를 알 수 있다. 이동 중에는 개수 자리에 "이동 중"을 보여 준다. */
function TabLabel({ label, count, on }: { label: string; count: number; on: boolean }) {
  const { pending } = useLinkStatus();

  return (
    <>
      <span>{label}</span>
      <span className={(on ? "text-white/80" : "text-zinc-400") + (pending ? " animate-pulse" : "")}>{pending ? "이동 중…" : `${count}명`}</span>
    </>
  );
}

/**
 * 매칭 화면의 탭: 서로 OK / 받은 소개 / 나를 선택한 분 / 내가 선택한 분. 탭마다 주소(/matches/...)가 따로 있다.
 * 탭마다 개수와 새 항목(N)을 보여 준다. 내용은 각 주소의 페이지가 그린다.
 */
export function MatchesTabs({ tabs }: { tabs: MatchesTab[] }) {
  const pathname = usePathname();

  return (
    <nav role="tablist" aria-label="매칭 목록" className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 shadow-sm">
      {tabs.map((t) => {
        const on = pathname === t.href || pathname.startsWith(`${t.href}/`);

        return (
          <Link
            key={t.href}
            href={t.href}
            role="tab"
            aria-selected={on}
            className={"relative flex min-h-14 flex-col items-center justify-center rounded-xl px-0.5 py-1.5 text-center text-[11px] font-bold leading-tight break-keep transition " + (on ? "bg-brand-500 text-white shadow" : "text-zinc-500")}
          >
            {t.hasNew || t.urgent ? <span className={"absolute right-1 top-1 size-2 rounded-full " + (on ? "bg-white" : "bg-brand-500")} aria-label={t.hasNew ? "새 항목" : "답이 필요해요"} /> : null}
            <TabLabel label={t.label} count={t.count} on={on} />
          </Link>
        );
      })}
    </nav>
  );
}
