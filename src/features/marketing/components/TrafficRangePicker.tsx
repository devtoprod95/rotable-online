"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export interface RangePreset {
  label: string;
  from:  string;
  to:    string;
}

/**
 * 대시보드 차트의 날짜 선택: 빠른 선택 버튼 + 시작일·종료일. 값은 주소(?from=&to=)에 담아 새로고침·공유해도 유지한다. 위 요약의 기간 탭(?days=)은 그대로 둔다.
 * 모바일(375px): 빠른 선택은 가로 스크롤 한 줄, 날짜 입력 두 개는 전체 폭으로 위아래.
 */
export function TrafficRangePicker({ from, to, max, days, presets }: { from: string; to: string; max: string; days: string | undefined; presets: RangePreset[] }) {
  const router = useRouter();
  const href   = (f: string, t: string): string => `/admin?${days ? `days=${days}&` : ""}from=${f}&to=${t}`;

  return (
    <div className="card-body border-bottom pb-3">
      <div className="d-flex gap-2 mb-3 overflow-auto pb-1">
        {presets.map((p) => (
          <Link key={p.label} href={href(p.from, p.to)} scroll={false} className={"btn btn-sm flex-shrink-0" + (p.from === from && p.to === to ? " btn-primary" : "")} style={{ minHeight: "2.5rem" }}>
            {p.label}
          </Link>
        ))}
      </div>
      <div className="row g-2">
        <div className="col-12 col-md-6">
          <label className="form-label mb-1" htmlFor="chart-from">시작일</label>
          <input id="chart-from" type="date" className="form-control" value={from} max={to} style={{ minHeight: "2.5rem" }} onChange={(e) => e.target.value && router.replace(href(e.target.value, to), { scroll: false })} />
        </div>
        <div className="col-12 col-md-6">
          <label className="form-label mb-1" htmlFor="chart-to">종료일</label>
          <input id="chart-to" type="date" className="form-control" value={to} min={from} max={max} style={{ minHeight: "2.5rem" }} onChange={(e) => e.target.value && router.replace(href(from, e.target.value), { scroll: false })} />
        </div>
      </div>
    </div>
  );
}
