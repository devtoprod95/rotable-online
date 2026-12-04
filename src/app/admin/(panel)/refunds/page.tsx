import type { Metadata } from "next";
import { Suspense } from "react";
import { MemberNameLink } from "@/features/member/components/MemberNameLink";
import { RefundButton } from "@/features/payment/components/RefundButton";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { MEMBER_STATUS, MEMBER_STATUS_LABEL } from "@/features/member/domain/member-options";
import { formatPrice, ORDER_STATUS_LABEL } from "@/features/payment/domain/payment";
import { formatDateTime } from "@/shared/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, pick } from "@/shared/lib/pagination";
import { listRefundCandidates, listRefunds, type RefundSort } from "@/features/payment/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

/** 매칭권 금액 표시. 운영진이 지급한 보유 매칭권으로 쓴 주문은 0원이라 금액 대신 "매칭권 1장"(환불하면 보유 매칭권이 1장 돌아간다). 실제 돈 환불은 운영진이 따로 한다. */
const matchTicketText = (amount: number): string => (amount > 0 ? formatPrice(amount) : "매칭권 1장");

export const metadata: Metadata = { title: "매칭권 환불" };

/** 환불 이력 정렬. 첫 항목(최신순)이 기본값이다. */
const SORTS: { value: RefundSort; label: string }[] = [
  { value: "newest", label: "환불 최신순" },
  { value: "oldest", label: "환불 오래된순" },
  { value: "amount", label: "금액 높은순" },
];

/**
 * 매칭권 환불. 매칭권은 서로 매칭 희망인 두 분이 모두 사야 연결된다.
 * 한쪽만 결제했고 상대의 귀책(탈퇴·미결제 등)으로 연결할 수 없으면, 운영진이 사유를 적어 결제한 쪽을 환불 처리한다.
 * 위: 환불 대상 후보(결제 완료 + 상대 미결제, 오래 기다린 순). 아래: 환불 이력.
 */
export default function AdminRefundsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="매칭권 환불" breadcrumb={[{ label: "결제" }, { label: "매칭권 환불" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <RefundsBody searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function RefundsBody({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage(ADMIN_PAGE.PAYMENTS);

  const params = await searchParams;
  const sort   = pick(params.sort, SORTS.map((s) => s.value), "newest");
  const now    = new Date();
  const [candidates, refunds] = await Promise.all([
    listRefundCandidates(),
    listRefunds({ sort, page: parsePage(params.page), size: PAGE_SIZE }),
  ]);

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">상대의 결제를 기다리는 매칭권</h3>
            <div className="text-secondary small">결제가 확인됐지만 상대가 아직 매칭권을 사지 않았어요. 상대의 귀책으로 연결할 수 없으면 환불해 주세요. 오래 기다린 순이에요.</div>
          </div>
        </div>
        {candidates.length === 0 ? (
          <div className="card-body">
            <EmptyState title="기다리는 매칭권이 없어요" />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>결제한 회원</th>
                  <th>상대</th>
                  <th>금액 · 결제 확인</th>
                  <th>작업</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((c) => {
                  const days = c.order.confirmedAt ? Math.floor((now.getTime() - c.order.confirmedAt.getTime()) / 86_400_000) : 0;

                  return (
                    <tr key={c.order.id}>
                      <td>
                        <MemberNameLink id={c.order.memberId} name={c.order.memberName} />
                        <div className="text-secondary small">{c.order.memberPhone} · 주문 #{c.order.id}</div>
                      </td>
                      <td>
                        <MemberNameLink id={c.partnerId} name={c.partnerName} />
                        <div className="small">
                          {c.partnerStatus === MEMBER_STATUS.WITHDRAWN ? <span className="badge bg-red-lt me-1">{MEMBER_STATUS_LABEL[MEMBER_STATUS.WITHDRAWN]}</span> : null}
                          <span className="text-secondary">매칭권 {c.partnerOrder === null ? "주문 없음" : ORDER_STATUS_LABEL[c.partnerOrder]}</span>
                        </div>
                      </td>
                      <td>
                        <div>{matchTicketText(c.order.amount)}</div>
                        <div className="text-secondary small">{c.order.confirmedAt ? `${formatDateTime(c.order.confirmedAt)} · ${days}일째` : "-"}</div>
                      </td>
                      <td>
                        <RefundButton orderId={c.order.id} summary={`${c.order.memberName}님 · 매칭권(상대: ${c.partnerName}) · ${matchTicketText(c.order.amount)}`} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">환불 이력</h3>
          <div className="card-actions d-flex justify-content-end">
            <SortSelect action="/admin/refunds" value={sort} options={SORTS} />
          </div>
        </div>
        {refunds.items.length === 0 ? (
          <div className="card-body">
            <EmptyState title="환불한 매칭권이 없어요" />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>회원 · 상대</th>
                  <th>금액</th>
                  <th>사유</th>
                  <th>처리</th>
                </tr>
              </thead>
              <tbody>
                {refunds.items.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <MemberNameLink id={r.memberId} name={r.memberName} />
                      <div className="text-secondary small">상대: {r.counterpart ?? "-"} · 주문 #{r.orderId}</div>
                    </td>
                    <td>{matchTicketText(r.amount)}</td>
                    <td className="text-wrap" style={{ maxWidth: "28rem", whiteSpace: "pre-wrap" }}>{r.reason}</td>
                    <td>
                      <div>{r.adminName ?? "삭제된 관리자"}</div>
                      <div className="text-secondary small">{formatDateTime(r.createdAt)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={refunds.page} total={refunds.total} size={refunds.size} hrefFor={(n) => `/admin/refunds${buildQuery({ sort: sort === "newest" ? undefined : sort, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
