"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RangePreset } from "@/features/marketing/domain/traffic-source";
import { DateRangePicker } from "@/shared/components/admin/DateRangePicker";

/**
 * 날짜 범위 선택(대시보드 차트·매출): 빠른 선택 버튼 + 시작일·종료일. 값은 주소(?from=&to=)에 담아 새로고침·공유해도 유지한다.
 * path 는 이동할 화면, query 는 함께 유지할 다른 주소 값(대시보드의 ?days=, 매출의 ?pay= 등).
 * 직접 고를 때는 달력(DateRangePicker, react-day-picker)에서 시작일 → 종료일을 누른다.
 * 데스크톱: 빠른 선택 버튼 한 줄, 그 아래 왼쪽에 범위 버튼(누르면 버튼 바로 아래로 두 달 달력). 모바일(375px): 빠른 선택은 가로 스크롤 한 줄, 범위 버튼은 그 아래 전체 폭(누르면 아래에서 올라오는 한 달 달력).
 */
export function TrafficRangePicker({ from, to, max, presets, path = "/admin", query = {}, bordered = true }: { from: string; to: string; max: string; presets: RangePreset[]; path?: string; query?: Record<string, string | undefined>; bordered?: boolean }) {
  const router = useRouter();
  const href   = (f: string, t: string): string => {
    const search = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => e[1] !== undefined && e[1] !== ""));
    search.set("from", f);
    search.set("to", t);

    return `${path}?${search.toString()}`;
  };

  return (
    <div className={bordered ? "card-body border-bottom pb-3" : "card-body"}>
      <div className="d-flex flex-column gap-2">
        <div className="d-flex gap-2 overflow-auto pb-1 pb-md-0 flex-md-wrap">
          {presets.map((p) => (
            <Link key={p.label} href={href(p.from, p.to)} scroll={false} className={"btn btn-sm flex-shrink-0" + (p.from === from && p.to === to ? " btn-primary" : "")} style={{ minHeight: "2.5rem" }}>
              {p.label}
            </Link>
          ))}
        </div>
        <div className="align-self-md-start" style={{ minWidth: "15rem" }}>
          <DateRangePicker from={from} to={to} max={max} onChange={(f, t) => router.replace(href(f, t), { scroll: false })} />
        </div>
      </div>
    </div>
  );
}
