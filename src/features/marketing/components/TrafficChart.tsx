"use client";

import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { TRAFFIC_METRICS, TRAFFIC_ROW_ORDER, TRAFFIC_SOURCE_LABEL, UNTRACKED, type TrafficMetric, type TrafficSeries, type TrafficSource } from "@/features/marketing/domain/traffic-source";

// 브라우저에서만 그린다(apexcharts 는 window 가 필요하다).
const Chart = dynamic(() => import("react-apexcharts"), { ssr: false, loading: () => <div className="text-secondary small py-5 text-center">차트를 불러오는 중…</div> });

/** 경로별 막대 색(Tabler 팔레트). 차트 라이브러리는 CSS 변수를 못 읽어 여기서 정한다. */
const SOURCE_COLOR: Record<string, string> = {
  munto:     "#206bc4",
  frip:      "#f76707",
  offline:   "#d63384",
  naver:     "#03c75a",
  other:     "#ae3ec9",
  direct:    "#667382",
  [UNTRACKED]: "#adb5bd",
};

const sourceName = (key: string): string => (key === UNTRACKED ? "기록 없음" : TRAFFIC_SOURCE_LABEL[key as TrafficSource]);

/**
 * 날짜별 추이(경로별 쌓은 막대). 위 버튼으로 방문자·가입·승인·매칭권 결제를 바꾼다.
 * 제목 한 줄, 그 아래 한 줄에 지표 버튼 4개를 전체 폭 균등(모바일·데스크톱 같음), 차트는 전체 폭 높이 260px, 범례는 차트 아래.
 */
export function TrafficChart({ series, children }: { series: TrafficSeries; children?: ReactNode }) {
  const [metric, setMetric] = useState<TrafficMetric>("visitors");

  const rows  = TRAFFIC_ROW_ORDER.map((key) => ({ key, values: series.data[metric][key] ?? [] })).filter((r) => r.values.some((v) => v > 0));
  const total = rows.reduce((sum, r) => sum + r.values.reduce((a, b) => a + b, 0), 0);

  return (
    <div className="card">
      <div className="card-header d-block">
        <h3 className="card-title mb-2">
          <i className="ti ti-chart-bar me-1" aria-hidden="true" />
          {series.unit === "week" ? "주별 추이" : "날짜별 추이"}
        </h3>
        <div className="btn-group w-100" role="group" aria-label="지표">
          {TRAFFIC_METRICS.map((m) => (
            <button key={m.value} type="button" className={"btn btn-sm" + (m.value === metric ? " btn-primary" : "")} aria-pressed={m.value === metric} style={{ minHeight: "2.5rem" }} onClick={() => setMetric(m.value)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {children}
      <div className="card-body">
        {total === 0 ? (
          <div className="text-secondary text-center py-5">이 기간에는 {TRAFFIC_METRICS.find((m) => m.value === metric)?.label} 기록이 없어요.</div>
        ) : (
          <Chart
            type="bar"
            height={260}
            series={rows.map((r) => ({ name: sourceName(r.key), data: r.values }))}
            options={{
              chart:       { stacked: true, toolbar: { show: false }, fontFamily: "inherit", animations: { enabled: false } },
              colors:      rows.map((r) => SOURCE_COLOR[r.key]),
              plotOptions: { bar: { columnWidth: "60%", borderRadius: 2 } },
              dataLabels:  { enabled: false },
              xaxis:       { categories: series.labels, tickAmount: Math.min(series.labels.length, 10), labels: { rotate: 0, hideOverlappingLabels: true } },
              yaxis:       { min: 0, forceNiceScale: true, labels: { formatter: (v: number) => String(Math.round(v)) } },
              legend:      { position: "bottom", horizontalAlign: "center" },
              grid:        { strokeDashArray: 4 },
              tooltip:     { shared: true, intersect: false, y: { formatter: (v: number) => `${v.toLocaleString("ko-KR")}명` } },
            }}
          />
        )}
      </div>
    </div>
  );
}
