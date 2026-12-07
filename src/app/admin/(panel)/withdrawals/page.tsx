import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { SearchForm } from "@/shared/components/admin/SearchForm";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { WITHDRAWAL_KEEP_YEARS } from "@/features/member/domain/member-options";
import { formatDateTime } from "@/shared/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/shared/lib/pagination";
import { listWithdrawalsForAdmin, type WithdrawalSort } from "@/features/member/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "탈퇴 회원" };

type Search = Promise<Record<string, string | undefined>>;

const SEARCH_TYPES = [
  { value: "name",  label: "이름" },
  { value: "phone", label: "휴대폰 번호" },
] as const;

/** 정렬. 첫 항목(탈퇴 최신순)이 기본값이다. */
const SORT_FILTER: { value: WithdrawalSort; label: string }[] = [
  { value: "newest", label: "탈퇴 최신순" },
  { value: "oldest", label: "탈퇴 오래된순" },
];

/** 탈퇴 회원 분리 보관(member_withdrawals). 결제·분쟁 확인용이라 최고관리자만 본다. 수정·삭제는 없고, 보관 기한이 지나면 예약 작업이 지운다. */
export default function AdminWithdrawalsPage({ searchParams }: { searchParams: Search }) {
  return (
    <AdminPage title="탈퇴 회원" breadcrumb={[{ label: "회원 · 소개" }, { label: "탈퇴 회원" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <WithdrawalList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function WithdrawalList({ searchParams }: { searchParams: Search }) {
  await requireAdminPage("super");

  const params = await searchParams;
  const type   = pick(params.type, SEARCH_TYPES.map((t) => t.value), "name");
  const q      = parseQuery(params.q);
  const sort   = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const result = await listWithdrawalsForAdmin({ searchType: type, q, sort, page: parsePage(params.page), size: PAGE_SIZE });
  const query  = { type: q === "" ? undefined : type, q: q === "" ? undefined : q, sort: sort === "newest" ? undefined : sort };

  return (
    <div className="d-flex flex-column gap-3">
      <div className="alert alert-info mb-0" role="note">
        탈퇴하면 프로필·사진은 바로 지우고, 결제·환불 분쟁을 확인할 수 있도록 이름·휴대폰 번호만 여기에 따로 보관해요(전자상거래법, 탈퇴 후 {WITHDRAWAL_KEEP_YEARS}년).
        기한이 지나면 자동으로 지워져요. 같은 번호로 다시 가입할 수 있고, 다시 가입하면 새 회원으로 시작해요.
      </div>

      <SearchForm action="/admin/withdrawals" searchTypes={[...SEARCH_TYPES]} type={type} q={q} placeholder="검색어를 입력해 주세요" sort={query.sort} />

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">탈퇴 회원 {result.total}명</h3>
          <div className="card-actions">
            <SortSelect action="/admin/withdrawals" value={sort} options={SORT_FILTER} />
          </div>
        </div>
        {result.items.length === 0 ? (
          <div className="card-body">
            <EmptyState title="보관 중인 탈퇴 회원이 없어요" message={q === "" ? undefined : "검색 조건을 바꾸거나 초기화해 보세요."} />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-vcenter card-table">
              <thead>
                <tr>
                  <th>회원</th>
                  <th>휴대폰 번호</th>
                  <th>주문</th>
                  <th>탈퇴 시각</th>
                  <th>보관 기한</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((w) => (
                  <tr key={w.memberId}>
                    <td>
                      {w.name === "" ? "-" : w.name}
                      <div className="text-secondary small">#{w.memberId}</div>
                    </td>
                    <td>{w.phone}</td>
                    <td>
                      결제 완료 {w.paidCount}건 · {w.paidAmount.toLocaleString("ko-KR")}원
                      {w.refundedCount > 0 ? <div className="text-secondary small">환불 완료 {w.refundedCount}건</div> : null}
                    </td>
                    <td className="text-secondary">{formatDateTime(w.withdrawnAt)}</td>
                    <td className="text-secondary">{formatDateTime(w.keepUntil)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/withdrawals${buildQuery({ ...query, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
