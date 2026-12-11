import type { Metadata } from "next";
import { Suspense } from "react";
import { GrantPayEdit } from "@/features/payment/components/GrantPayEdit";
import { MemberNameLink } from "@/features/member/components/MemberNameLink";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { PaymentSettingsForm } from "@/features/payment/components/PaymentSettingsForm";
import { ResponsiveRecords } from "@/features/system/components/ServerDashboardParts";
import { SearchForm, type SearchFilter } from "@/shared/components/admin/SearchForm";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PURCHASE_KIND, PURCHASE_KIND_LABEL, TICKET_STATUS, TICKET_STATUS_LABEL, PAY_METHOD_LABEL } from "@/features/payment/domain/payment";
import { PAYMENT_SORTS, SALES_FILTERS, SALES_KINDS, SALES_METHODS, SALES_SEARCH_TYPES, grantProductText, won, type PaymentRow, type SalesFilter } from "@/features/payment/domain/sales";
import { formatDateTime } from "@/shared/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/shared/lib/pagination";
import { getPaymentSettings, listPayments, listPlans } from "@/features/payment/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "결제 관리" };

/**
 * 결제 관리. 결제 = 운영진이 확인하고 넣은 지급(payment_purchases) 한 건이다. 매출 화면과 같은 표·같은 검색 조건을 읽어 건수·금액이 맞는다.
 * 소개권·매칭권·선호 조건이 모두 보인다. 소개권·매칭권은 연결된 주문의 환불·반환을 함께 보여 준다(원본은 payment_tickets.status·payment_refunds).
 * 모바일(375px): 검색·필터는 위아래로 쌓이고, 목록은 한 건씩 카드(회원 이름이 제목, 아래로 상품·금액·결제수단·환불·시각). [수정]은 카드 오른쪽 위.
 */
export default function AdminPaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="결제 관리" breadcrumb={[{ label: "결제" }, { label: "결제 관리" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <PaymentsBody searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function PaymentsBody({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage(ADMIN_PAGE.PAYMENTS);

  const params = await searchParams;
  const method = pick(params.method, ["all", ...SALES_METHODS], "all");
  const kind   = pick(params.kind, ["all", ...SALES_KINDS], "all");
  const sort   = pick(params.sort, PAYMENT_SORTS.map((s) => s.value), "newest");
  const filter: SalesFilter = {
    type:   pick(params.type, SALES_SEARCH_TYPES.map((t) => t.value), "name"),
    q:      parseQuery(params.q),
    method: method === "all" ? null : method,
    kind:   kind === "all" ? null : kind,
    pay:    pick(params.pay, SALES_FILTERS.map((f) => f.value), "all"),
  };
  const query = {
    type:   filter.q === "" ? undefined : filter.type,
    q:      filter.q === "" ? undefined : filter.q,
    method: method === "all" ? undefined : method,
    kind:   kind === "all" ? undefined : kind,
    pay:    filter.pay === "all" ? undefined : filter.pay,
    sort:   sort === "newest" ? undefined : sort,
  };
  const filters: SearchFilter[] = [
    { name: "kind",   label: "상품",      value: kind,       select: true, options: [{ value: "all", label: "전체" }, ...SALES_KINDS.map((k) => ({ value: k, label: PURCHASE_KIND_LABEL[k] }))] },
    { name: "method", label: "결제수단",  value: method,     select: true, options: [{ value: "all", label: "전체" }, ...SALES_METHODS.map((m) => ({ value: m, label: PAY_METHOD_LABEL[m] }))] },
    { name: "pay",    label: "유료·무료", value: filter.pay, select: true, options: SALES_FILTERS.map((f) => ({ value: f.value, label: f.label })) },
  ];
  const searching = filter.q !== "" || method !== "all" || kind !== "all" || filter.pay !== "all";
  const [settings, plans, result] = await Promise.all([
    getPaymentSettings(),
    listPlans(),
    listPayments({ filter, sort, page: parsePage(params.page), size: PAGE_SIZE }),
  ]);

  return (
    <div className="d-flex flex-column gap-3">
      <div className="alert alert-info mb-0" role="note">
        계좌이체·프립 구매는 서비스에 저장되지 않아요. 회원이 카카오톡 오픈채팅에 남긴 입금자명·구매한 상품(프립은 리뷰 인증)을 확인한 뒤,
        회원 상세의 <b>소개 · 소개권 관리 &gt; 지급</b>에서 소개권·매칭권·선호 조건을 넣어 주세요(받은 금액·결제수단과 함께). 지급하면 아래 결제 목록과 매출에 같이 생겨요.
      </div>

      <PaymentSettingsForm settings={settings} plans={plans.filter((p) => !p.unlimited)} />

      <SearchForm action="/admin/payments" searchTypes={[...SALES_SEARCH_TYPES]} type={filter.type} q={filter.q} placeholder="회원 이름 또는 휴대폰 번호" filters={filters} sort={query.sort} />

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">결제 목록 {result.total.toLocaleString("ko-KR")}건</h3>
          <div className="card-actions">
            <SortSelect action="/admin/payments" value={sort} options={[...PAYMENT_SORTS]} />
          </div>
        </div>
        <div className="card-body">
          {result.items.length === 0 ? (
            <EmptyState title="결제가 없어요" message={searching ? "검색 조건을 바꾸거나 초기화해 보세요." : undefined} />
          ) : (
            <ResponsiveRecords
              columns={["일시", "회원", "상품", "받은 금액", "결제수단", "환불", "명목 · 처리"]}
              numericColumns={[3]}
              titleIndex={1}
              rows={result.items.map((r) => ({
                key:    r.id,
                action: <GrantPayEdit id={r.id} amount={r.amount} method={r.method} summary={`${r.memberName} · ${PURCHASE_KIND_LABEL[r.kind]} · ${formatDateTime(r.createdAt)}`} />,
                cells:  [
                  <span key="t" className="text-secondary">{formatDateTime(r.createdAt)}</span>,
                  <span key="m">
                    {r.memberName === WITHDRAWN_NAME ? <span className="adm-name-withdrawn">{r.memberName}</span> : <MemberNameLink id={r.memberId} name={r.memberName} />}
                    {r.memberPhone !== "" ? <span className="d-block text-secondary small">{r.memberPhone}</span> : null}
                  </span>,
                  <span key="p"><span className="badge bg-purple-lt me-1">{PURCHASE_KIND_LABEL[r.kind]}</span>{grantProductText(r)}</span>,
                  r.amount > 0 ? won(r.amount) : <span key="f" className="badge bg-yellow-lt">무료 · 0원</span>,
                  PAY_METHOD_LABEL[r.method],
                  <RefundCell key="r" row={r} />,
                  <span key="n" className="text-secondary">{r.reason} · {r.adminName ?? "시스템"}</span>,
                ],
              }))}
            />
          )}
        </div>
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/payments${buildQuery({ ...query, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}

/**
 * 환불 칸. 소개권은 주문 1건의 상태(결제 완료·환불 완료), 매칭권은 지급한 장수 중 쓴 장수·환불한 장수, 선호 조건은 주문이 없어 "-".
 * 상태 이름은 TICKET_STATUS_LABEL 한 곳에서 읽는다(status-label 규칙). 돌려준 금액이 있으면 함께 적는다.
 */
function RefundCell({ row }: { row: PaymentRow }) {
  const money = row.refundAmount > 0 ? <span className="d-block small text-danger">-{won(row.refundAmount)}</span> : null;

  if (row.kind === PURCHASE_KIND.PICK) {
    return <span className="text-secondary">-</span>;
  }

  if (row.kind === PURCHASE_KIND.PLAN) {
    const refunded = row.refunded > 0;

    return (
      <span>
        <span className={`badge ${refunded ? "bg-orange-lt" : "bg-green-lt"}`}>{TICKET_STATUS_LABEL[refunded ? TICKET_STATUS.REFUNDED : TICKET_STATUS.CONFIRMED]}</span>
        {money}
      </span>
    );
  }

  return (
    <span>
      <span className="text-secondary small">{row.quantity}장 중 {row.used}장 사용</span>
      {row.refunded > 0 ? <span className="badge bg-orange-lt ms-1">{TICKET_STATUS_LABEL[TICKET_STATUS.REFUNDED]} {row.refunded}장</span> : null}
      {money}
    </span>
  );
}
