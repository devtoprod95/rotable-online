import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberNameLink } from "@/features/member/components/MemberNameLink";
import { PaymentSettingsForm } from "@/features/payment/components/PaymentSettingsForm";
import { SearchForm, type SearchFilter } from "@/shared/components/admin/SearchForm";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { OrderStatusBadge } from "@/features/payment/components/OrderStatusBadge";
import { ORDER_KIND, orderPriceLabel, planCountText, ORDER_KIND_LABEL, ORDER_STATUS, ORDER_STATUS_LABEL, type OrderKind, type OrderStatus } from "@/features/payment/domain/payment";
import { formatDateTime } from "@/shared/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/shared/lib/pagination";
import { getPaymentSettings, listOrdersForAdmin, listPlans, type OrderSearchType, type OrderSort } from "@/features/payment/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "결제 관리" };

const FILTERS = [
  { value: "all", label: "전체" },
  ...Object.values(ORDER_STATUS).map((status) => ({ value: status as string, label: ORDER_STATUS_LABEL[status] })),
];

const KIND_FILTERS = [
  { value: "all", label: "전체" },
  ...Object.values(ORDER_KIND).map((kind) => ({ value: kind as string, label: ORDER_KIND_LABEL[kind] })),
];

const SEARCH_TYPES: { value: OrderSearchType; label: string }[] = [
  { value: "name",        label: "회원 이름" },
  { value: "phone",       label: "휴대폰 번호" },
  { value: "counterpart", label: "매칭권 상대 이름" },
  { value: "order",       label: "주문 번호" },
];

/** 정렬. 첫 항목(최신순)이 기본값이다. */
const SORTS: { value: OrderSort; label: string }[] = [
  { value: "newest", label: "주문 최신순" },
  { value: "oldest", label: "주문 오래된순" },
  { value: "amount", label: "금액 높은순" },
];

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
  const status = pick(params.status, FILTERS.map((f) => f.value), "all");
  const kind   = pick(params.kind, KIND_FILTERS.map((f) => f.value), "all");
  const type   = pick(params.type, SEARCH_TYPES.map((t) => t.value), "name");
  const q      = parseQuery(params.q);
  const sort   = pick(params.sort, SORTS.map((s) => s.value), "newest");
  const query  = { type: q === "" ? undefined : type, q: q === "" ? undefined : q, status: status === "all" ? undefined : status, kind: kind === "all" ? undefined : kind, sort: sort === "newest" ? undefined : sort };
  const filters: SearchFilter[] = [
    { name: "status", label: "상태", value: status, options: FILTERS },
    { name: "kind",   label: "종류", value: kind,   options: KIND_FILTERS },
  ];
  const [settings, plans, result] = await Promise.all([
    getPaymentSettings(),
    listPlans(),
    listOrdersForAdmin({ status: status === "all" ? null : (status as OrderStatus), kind: kind === "all" ? null : (kind as OrderKind), searchType: type, q, sort, page: parsePage(params.page), size: PAGE_SIZE }),
  ]);

  return (
    <div className="d-flex flex-column gap-3">
      <div className="alert alert-info mb-0" role="note">
        계좌이체·프립 구매는 서비스에 저장되지 않아요. 회원이 카카오톡 오픈채팅에 남긴 입금자명·구매한 상품(프립은 리뷰 인증)을 확인한 뒤,
        회원 상세의 <b>소개 · 소개권 관리 &gt; 지급</b>에서 소개권·매칭권을 넣어 주세요(명목: 계좌이체 구매 / 프립 구매). 지급하면 아래 주문 목록에 생겨요.
      </div>

      <PaymentSettingsForm settings={settings} plans={plans.filter((p) => !p.unlimited)} />

      <SearchForm action="/admin/payments" searchTypes={SEARCH_TYPES} type={type} q={q} placeholder="검색어를 입력해 주세요" filters={filters} sort={query.sort} />

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">주문 목록 {result.total}건</h3>
          <div className="card-actions">
            <SortSelect action="/admin/payments" value={sort} options={SORTS} />
          </div>
        </div>
        {result.items.length === 0 ? (
          <div className="card-body">
            <EmptyState title="주문이 없어요" message={q === "" && status === "all" && kind === "all" ? undefined : "검색 조건을 바꾸거나 초기화해 보세요."} />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>주문</th>
                  <th>회원</th>
                  <th>상품</th>
                  <th>금액</th>
                  <th>상태</th>
                  <th>주문 시각</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((o) => {
                  const product = o.kind === ORDER_KIND.PLAN
                    ? `소개권 ${o.planName} (${planCountText({ profileCount: o.profileCount, unlimited: o.planUnlimited })})`
                    : `매칭권 (상대: ${o.counterpart ?? "-"})`;

                  return (
                    <tr key={o.id}>
                      <td className="text-secondary">#{o.id}</td>
                      <td>
                        <MemberNameLink id={o.memberId} name={o.memberName} />
                        <div className="text-secondary small">{o.memberPhone}</div>
                      </td>
                      <td>
                        <span className="badge bg-purple-lt me-1">{ORDER_KIND_LABEL[o.kind]}</span>
                        {product}
                      </td>
                      <td>{orderPriceLabel(o)}</td>
                      <td>
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td className="text-secondary">{formatDateTime(o.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/payments${buildQuery({ ...query, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
