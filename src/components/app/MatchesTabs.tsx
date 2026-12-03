"use client";

import { useState, type ReactNode } from "react";

export interface MatchesTab {
  key:     string;
  label:   string;
  count:   number;
  hasNew:  boolean;   // 아직 확인하지 않은 항목이 있음(N 표시)
  content: ReactNode;
}

/**
 * 매칭 화면의 탭: 받은 소개 / 나를 선택한 분 / 내가 선택한 분. 탭마다 개수와 새 항목(N)을 보여 준다.
 * 내용은 서버에서 그려 넘겨 받고, 지금 고른 탭의 내용만 보여 준다.
 */
export function MatchesTabs({ tabs }: { tabs: MatchesTab[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  const current             = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 shadow-sm">
        {tabs.map((t) => {
          const on = t.key === current?.key;

          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(t.key)}
              className={"flex min-h-12 flex-col items-center justify-center rounded-xl px-1 py-1.5 text-xs font-bold leading-tight transition " + (on ? "bg-brand-500 text-white shadow" : "text-zinc-500")}
            >
              <span>{t.label}{t.hasNew ? <span className={"ml-1 rounded-full px-1.5 py-0.5 align-middle text-[10px] font-extrabold " + (on ? "bg-white text-brand-600" : "bg-brand-500 text-white")}>N</span> : null}</span>
              <span className={on ? "text-white/80" : "text-zinc-400"}>{t.count}명</span>
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{current?.content}</div>
    </div>
  );
}
