"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { PAY_METHOD, PAY_METHOD_LABEL, type PayMethod } from "@/features/payment/domain/payment";
import { SALES_METHODS, won, type SalesSeries } from "@/features/payment/domain/sales";

// 브라우저에서만 그린다(apexcharts 는 window 가 필요하다).
const Chart = dynamic(() => import("react-apexcharts"), { ssr: false, loading: () => <div className="text-secondary small py-5 text-center">차트를 불러오는 중…</div> });

/** 결제수단별 막대 색(Tabler 팔레트). 차트 라이브러리는 CSS 변수를 못 읽어 여기서 정한다. 문토·프립은 유입 경로 차트와 같은 색이다. */
export const SALES_COLOR: Record<PayMethod, string> = {
  [PAY_METHOD.BANK]:  "#2fb344",
  [PAY_METHOD.FRIP]:  "#f76707",
  [PAY_METHOD.MUNTO]: "#206bc4",
};

/** 세로축 눈금: 만원 단위로 줄여 쓴다(예: 12만). */
const axisText = (v: number): string => (v >= 10_000 ? `${Math.round(v / 1000) / 10}만` : String(Math.round(v)));

/**
 * 날짜별(길면 달별) 매출 차트: 결제수단별로 쌓은 막대. 위 버튼으로 받은 금액(총액)·정산액(수수료 뺀 금액)을 바꾼다.
 * 제목 한 줄, 그 아래 버튼 두 개 전체 폭(모바일·데스크톱 같음), 차트는 전체 폭 높이 260px, 범례는 차트 아래.
 * 마우스를 올리면(모바일은 누르면) 그날 결제수단별 금액과 합계가 보인다.
 */
export function SalesChart({ series }: { series: SalesSeries }) {
  const [view, setView] = useState<"gross" | "net">("gross");
  const source = view === "gross" ? series.data : series.net;
  const rows  = SALES_METHODS.map((method) => ({ method, values: source[method] ?? [] })).filter((r) => r.values.some((v) => v > 0));
  const total = rows.reduce((sum, r) => sum + r.values.reduce((a, b) => a + b, 0), 0);

  return (
    <div className="card">
      <div className="card-header d-block">
        <h3 className="card-title mb-2">
          <i className="ti ti-chart-bar me-1" aria-hidden="true" />
          {series.unit === "month" ? "달별 매출" : "날짜별 매출"}
        </h3>
        <div className="btn-group w-100" role="group" aria-label="금액 기준">
          {([["gross", "받은 금액"], ["net", "정산액(수수료 제외)"]] as const).map(([value, label]) => (
            <button key={value} type="button" className={"btn btn-sm" + (view === value ? " btn-primary" : "")} aria-pressed={view === value} style={{ minHeight: "2.5rem" }} onClick={() => setView(value)}>{label}</button>
          ))}
        </div>
      </div>
      <div className="card-body">
        {total === 0 ? (
          <div className="text-secondary text-center py-5">이 기간에는 받은 금액 기록이 없어요.</div>
        ) : (
          <Chart
            type="bar"
            height={260}
            series={rows.map((r) => ({ name: `${PAY_METHOD_LABEL[r.method]} ${won(r.values.reduce((a, b) => a + b, 0))}`, data: r.values }))}
            options={{
              chart:       { stacked: true, toolbar: { show: false }, fontFamily: "inherit", animations: { enabled: false } },
              colors:      rows.map((r) => SALES_COLOR[r.method]),
              plotOptions: { bar: { columnWidth: "60%", borderRadius: 2 } },
              dataLabels:  { enabled: false },
              xaxis:       { categories: series.labels, tickAmount: Math.min(series.labels.length, 10), labels: { rotate: 0, hideOverlappingLabels: true } },
              yaxis:       { min: 0, forceNiceScale: true, labels: { formatter: axisText } },
              legend:      { position: "bottom", horizontalAlign: "center" },
              grid:        { strokeDashArray: 4 },
              tooltip:     { shared: true, intersect: false, y: { formatter: (v: number) => won(v) } },
            }}
          />
        )}
      </div>
    </div>
  );
}
