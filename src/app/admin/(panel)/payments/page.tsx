import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PaymentOrderActions } from "@/components/admin/PaymentOrderActions";
import { PaymentSettingsForm } from "@/components/admin/PaymentSettingsForm";
import { SortSelect } from "@/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { ORDER_KIND, orderPriceLabel, ORDER_KIND_LABEL, ORDER_STATUS, ORDER_STATUS_LABEL, type OrderStatus } from "@/domain/payment";
import { formatDateTime } from "@/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, pick } from "@/lib/pagination";
import { getPaymentSettings, listOrdersForAdmin, listPlans, type OrderSort } from "@/server/repositories/payment";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "결제 관리" };

const FILTERS = [
  { value: "all", label: "전체" },
  ...Object.values(ORDER_STATUS).map((status) => ({ value: status as string, label: ORDER_STATUS_LABEL[status] })),
];

/** 정렬. 첫 항목(최신순)이 기본값이다. */
const SORTS: { value: OrderSort; label: string }[] = [
  { value: "newest", label: "주문 최신순" },
  { value: "oldest", label: "주문 오래된순" },
  { value: "amount", label: "금액 높은순" },
];

const BADGE: Record<OrderStatus, string> = {
  [ORDER_STATUS.WAITING]:   "bg-yellow-lt",
  [ORDER_STATUS.REPORTED]:  "bg-blue-lt",
  [ORDER_STATUS.CONFIRMED]: "bg-green-lt",
  [ORDER_STATUS.CANCELLED]: "bg-secondary-lt",
  [ORDER_STATUS.REFUNDED]:  "bg-orange-lt",
};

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
  const sort   = pick(params.sort, SORTS.map((s) => s.value), "newest");
  const [settings, plans, result] = await Promise.all([
    getPaymentSettings(),
    listPlans(),
    listOrdersForAdmin({ status: status === "all" ? null : (status as OrderStatus), sort, page: parsePage(params.page), size: PAGE_SIZE }),
  ]);

  return (
    <div className="d-flex flex-column gap-3">
      <PaymentSettingsForm settings={settings} plans={plans} />

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">주문 목록</h3>
          <div className="card-actions d-flex flex-wrap align-items-center justify-content-end gap-2">
            <div className="btn-list justify-content-end">
              {FILTERS.map((f) => (
                <Link key={f.value} href={`/admin/payments${buildQuery({ status: f.value === "all" ? undefined : f.value, sort: sort === "newest" ? undefined : sort })}`} className={"btn btn-sm " + (status === f.value ? "btn-primary" : "btn-outline-secondary")}>
                  {f.label}
                </Link>
              ))}
            </div>
            <SortSelect action="/admin/payments" value={sort} options={SORTS} />
          </div>
        </div>
        {result.items.length === 0 ? (
          <div className="card-body">
            <EmptyState title="주문이 없어요" />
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
                  <th className="w-1" />
                </tr>
              </thead>
              <tbody>
                {result.items.map((o) => {
                  const product = o.kind === ORDER_KIND.PLAN
                    ? `이용권 ${o.planName} (소개 ${o.profileCount}명${o.pickCount > 0 ? `, 선호 조건 ${o.pickCount}개 추가` : ""})`
                    : `매칭권 (상대: ${o.counterpart ?? "-"})`;

                  return (
                    <tr key={o.id}>
                      <td className="text-secondary">#{o.id}</td>
                      <td>
                        <Link href={`/admin/members/${o.memberId}`} className="fw-bold">{o.memberName}</Link>
                        <div className="text-secondary small">{o.memberPhone}</div>
                      </td>
                      <td>
                        <span className="badge bg-purple-lt me-1">{ORDER_KIND_LABEL[o.kind]}</span>
                        {product}
                      </td>
                      <td>{orderPriceLabel(o)}</td>
                      <td>
                        <span className={`badge ${BADGE[o.status]}`}>{ORDER_STATUS_LABEL[o.status]}</span>
                        {o.cancelledAt ? <div className="text-secondary small">{formatDateTime(o.cancelledAt)}</div> : null}
                      </td>
                      <td className="text-secondary">{formatDateTime(o.createdAt)}</td>
                      <td>
                        {o.status === ORDER_STATUS.WAITING || o.status === ORDER_STATUS.REPORTED ? (
                          <PaymentOrderActions orderId={o.id} summary={`${o.memberName}님 · ${product} · ${orderPriceLabel(o)}`} />
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/payments${buildQuery({ status: status === "all" ? undefined : status, sort: sort === "newest" ? undefined : sort, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
