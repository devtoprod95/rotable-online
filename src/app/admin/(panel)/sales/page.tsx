import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { GrantPayEdit } from "@/features/payment/components/GrantPayEdit";
import { MemberQuickView } from "@/features/member/components/MemberQuickView";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { TrafficRangePicker } from "@/features/marketing/components/TrafficRangePicker";
import { SALES_COLOR, SalesChart } from "@/features/payment/components/SalesChart";
import { FeeRateEditor } from "@/features/payment/components/FeeRateEditor";
import { ResponsiveRecords } from "@/features/system/components/ServerDashboardParts";
import { AdminPage, EmptyState, Section, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PURCHASE_KIND, PURCHASE_KIND_LABEL, PAY_METHOD_LABEL } from "@/features/payment/domain/payment";
import { SALES_FILTERS, SALES_KINDS, SALES_METHODS, SALES_SEARCH_TYPES, won, type SalesFilter } from "@/features/payment/domain/sales";
import { SearchForm, type SearchFilter } from "@/shared/components/admin/SearchForm";
import { chartPresets, parseChartRange, rateText } from "@/features/marketing/domain/traffic-source";
import { getSalesSummary } from "@/features/payment/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";
import { formatDateTime } from "@/shared/lib/format-date";
import { parseQuery, pick } from "@/shared/lib/pagination";

export const metadata: Metadata = { title: "매출" };

/**
 * 매출. 위: 날짜 범위 선택(빠른 선택 + 시작일·종료일, 기본 오늘, 최대 1년)과 합계 카드(받은 금액·환불·수수료·정산액). 가운데: 날짜별(길면 달별) 매출 차트와 결제수단별·상품별 표. 아래: 결제 내역.
 * 매출은 저장하지 않고 조회할 때 지급(payment_purchases)의 받은 금액을 합친다. 금액을 넣지 않은 지급이 있으면 위에 알린다.
 * 결제 내역의 회원은 썸네일과 이름으로 보이고, 누르면 회원 정보 모달(MemberQuickView)이 열린다.
 * 모바일(375px): 날짜 빠른 선택은 가로 스크롤 한 줄·날짜 입력은 위아래, 합계는 2×2, 차트는 전체 폭, 표는 카드 목록, 결제 내역은 한 건씩 카드.
 */
export default function AdminSalesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="매출" breadcrumb={[{ label: "결제" }, { label: "매출" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <SalesBody searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function SalesBody({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage(ADMIN_PAGE.PAYMENTS);
  await connection(); // 기간 기준 시각(Date.now)을 요청 때 읽는다

  const params  = await searchParams;
  const range   = parseChartRange(params.from, params.to); // 한국 시간 날짜. 형식이 틀리면 오늘 하루
  const presets = chartPresets();
  const method  = pick(params.method, ["all", ...SALES_METHODS], "all");
  const kind    = pick(params.kind, ["all", ...SALES_KINDS], "all");
  const filter: SalesFilter = {
    type:   pick(params.type, SALES_SEARCH_TYPES.map((t) => t.value), "name"),
    q:      parseQuery(params.q),
    method: method === "all" ? null : method,
    kind:   kind === "all" ? null : kind,
    pay:    pick(params.pay, SALES_FILTERS.map((f) => f.value), "all"),
  };
  const summary = await getSalesSummary(range.since, range.until, filter);
  const filters: SearchFilter[] = [
    { name: "method", label: "결제수단",  value: method,     select: true, options: [{ value: "all", label: "전체" }, ...SALES_METHODS.map((m) => ({ value: m, label: PAY_METHOD_LABEL[m] }))] },
    { name: "kind",   label: "상품",      value: kind,       select: true, options: [{ value: "all", label: "전체" }, ...SALES_KINDS.map((k) => ({ value: k, label: PURCHASE_KIND_LABEL[k] }))] },
    { name: "pay",    label: "유료·무료", value: filter.pay, select: true, options: SALES_FILTERS.map((f) => ({ value: f.value, label: f.label })) },
  ];
  const searching = filter.q !== "" || method !== "all" || kind !== "all" || filter.pay !== "all";

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <TrafficRangePicker from={range.from} to={range.to} max={presets.today} presets={presets.list} path="/admin/sales" query={{ type: params.type, q: filter.q || undefined, method: params.method, kind: params.kind, pay: params.pay }} bordered={false} />
      </div>

      <SearchForm action="/admin/sales" searchTypes={[...SALES_SEARCH_TYPES]} type={filter.type} q={filter.q} placeholder="회원 이름 또는 휴대폰 번호" filters={filters} keep={{ from: range.from, to: range.to }} />

      {searching ? <div className="text-secondary small"><i className="ti ti-filter me-1" aria-hidden="true" />검색 조건이 아래 합계·차트·표·결제 내역에 모두 적용돼 있어요.</div> : null}

      <div className="row row-cards g-2 g-md-3">
        <Total label="받은 금액"  value={won(summary.total)}  note={`결제 ${summary.paidCount.toLocaleString("ko-KR")}건 · 무료 ${summary.freeCount.toLocaleString("ko-KR")}건`} icon="coin"           tone="blue" />
        <Total label="환불"       value={won(summary.refund)} note={`${summary.refundCount.toLocaleString("ko-KR")}건 · 환불 후 매출 ${won(summary.total - summary.refund)}`}            icon="receipt-refund" tone="red" />
        <Total label="수수료"     value={won(summary.fee)}    note="프립·문토 등 플랫폼"                                                                                         icon="percentage"     tone="orange" />
        <Total label="정산액"     value={won(summary.net)}    note="받은 금액 - 환불 - 수수료"                                                                                   icon="wallet"         tone="green" />
      </div>

      <SalesChart series={summary.series} />

      <FeeRateEditor rates={summary.rates} today={presets.today} />

      <div className="row row-cards g-2 g-md-3">
        <div className="col-12 col-lg-6">
          <Section title="결제수단별" icon="wallet" fill>
            <ResponsiveRecords
              columns={["결제수단", "유료", "무료", "받은 금액", "환불", "수수료", "정산액", "비중"]}
              numericColumns={[1, 2, 3, 4, 5, 6, 7]}
              rows={summary.byMethod.map((r) => ({
                key:   r.method,
                cells: [
                  <span key="m"><span className="badge me-2" style={{ background: SALES_COLOR[r.method] }}>&nbsp;</span>{PAY_METHOD_LABEL[r.method]}</span>,
                  r.count.toLocaleString("ko-KR"),
                  r.free.toLocaleString("ko-KR"),
                  won(r.amount),
                  r.refund > 0 ? `-${won(r.refund)}` : "-",
                  `${won(r.fee)} (${r.rate}%)`,
                  won(r.amount - r.refund - r.fee),
                  rateText(r.amount, summary.total),
                ],
              }))}
            />
          </Section>
        </div>
        <div className="col-12 col-lg-6">
          <Section title="상품별" icon="package" fill>
            <ResponsiveRecords
              columns={["상품", "건수", "받은 금액", "환불", "정산액", "비중"]}
              numericColumns={[1, 2, 3, 4, 5]}
              rows={summary.byKind.map((r) => ({
                key:   r.kind,
                cells: [PURCHASE_KIND_LABEL[r.kind], r.count.toLocaleString("ko-KR"), won(r.amount), r.refund > 0 ? `-${won(r.refund)}` : "-", won(r.amount - r.refund - r.fee), rateText(r.amount, summary.total)],
              }))}
            />
          </Section>
        </div>
      </div>

      <Section title={`결제 내역 ${summary.recent.length.toLocaleString("ko-KR")}건`} icon="list-details">
        {summary.recent.length === 0 ? (
          <EmptyState title="해당하는 내역이 없어요" message={searching ? "검색 조건이나 날짜를 바꿔 보세요." : "지급할 때 받은 금액과 결제수단을 넣으면 여기에 쌓여요."} />
        ) : (
          <ResponsiveRecords
            columns={["일시", "회원", "상품", "결제수단", "받은 금액", "정산액", "명목"]}
            numericColumns={[4, 5]}
            titleIndex={1}
            rows={summary.recent.map((r) => ({
              key:    r.id,
              action: <GrantPayEdit id={r.id} amount={r.amount} method={r.method} summary={`${r.memberName} · ${PURCHASE_KIND_LABEL[r.kind]} · ${formatDateTime(r.createdAt)}`} />,
              cells:  [
                <span key="t" className="text-secondary">{formatDateTime(r.createdAt)}</span>,
                <span key="n" className="d-inline-flex align-items-center gap-2">
                  {r.photoId !== null ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/photos/${r.photoId}?w=96`} alt="" className="avatar avatar-sm rounded-circle object-fit-cover flex-shrink-0" loading="lazy" decoding="async" />
                  ) : (
                    <span className="avatar avatar-sm rounded-circle flex-shrink-0" aria-hidden="true">{r.memberName.slice(0, 1)}</span>
                  )}
                  {r.memberName === WITHDRAWN_NAME ? <span className="adm-name-withdrawn">{r.memberName}</span> : <MemberQuickView memberId={r.memberId} name={r.memberName} />}
                </span>,
                `${PURCHASE_KIND_LABEL[r.kind]}${r.kind === PURCHASE_KIND.PLAN ? "" : ` +${r.quantity}${r.kind === PURCHASE_KIND.MATCH ? "장" : "개"}`}`,
                PAY_METHOD_LABEL[r.method],
                r.amount > 0 ? won(r.amount) : <span key="u" className="badge bg-yellow-lt">무료 · 0원</span>,
                r.amount > 0 ? <span key="net">{won(r.amount - r.fee)}{r.fee > 0 ? <span className="text-secondary small ms-1">(-{r.ratePercent}%)</span> : null}</span> : "-",
                <span key="r" className="text-secondary">{r.reason}</span>,
              ],
            }))}
          />
        )}
        <div className="text-secondary small mt-2">최근 100건까지 보여요. 탈퇴한 회원의 결제도 ‘탈퇴 회원’으로 남아 합계에 들어가요. 0원은 무료 지급으로 보고, [수정]으로 받은 금액과 결제수단을 바로 고칠 수 있어요. 환불은 환불한 날 기준으로 위 합계에서 빠지고, 건별 환불은 결제 관리·환불 · 반환 화면에서 봐요.</div>
      </Section>
    </div>
  );
}

function Total({ label, value, note, icon, tone }: { label: string; value: ReactNode; note: string; icon: string; tone: string }) {
  return (
    <div className="col-6 col-lg-3">
      <div className="card h-100">
        <div className="card-body p-2 p-md-3 d-flex align-items-center gap-3">
          <span className={`avatar avatar-md bg-${tone}-lt d-none d-sm-inline-flex flex-shrink-0`}>
            <i className={`ti ti-${icon} fs-2`} aria-hidden="true" />
          </span>
          <div className="w-100 text-center text-sm-start" style={{ minWidth: 0 }}>
            <div className="text-secondary">{label}</div>
            <div className="adm-stat text-break">{value}</div>
            <div className="text-secondary small text-break">{note}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
