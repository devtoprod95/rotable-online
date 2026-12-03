import type { Metadata } from "next";
import { Suspense } from "react";
import { IntroHistoryTable, MATCH_HINT } from "@/components/admin/IntroHistoryTable";
import { SearchForm } from "@/components/admin/SearchForm";
import { SortSelect } from "@/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { INTRO_RESPONSE, INTRO_RESPONSE_LABEL, type IntroResponse } from "@/domain/payment";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/lib/pagination";
import { listIntroductionHistory } from "@/server/repositories/introduction";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "소개 이력" };

const SEARCH_TYPES = [
  { value: "member", label: "소개받은 회원 이름" },
  { value: "target", label: "소개된 상대 이름" },
] as const;

const RESPONSE_FILTER = [
  { value: "all", label: "전체" },
  ...Object.values(INTRO_RESPONSE).map((value) => ({ value: value as string, label: INTRO_RESPONSE_LABEL[value] })),
];

const MATCH_FILTER = [
  { value: "all",     label: "전체" },
  { value: "matched", label: "매칭 성사만" },
];

const SORT_FILTER = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
] as const;

export default function AdminIntroductionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="소개 이력" breadcrumb={[{ label: "회원" }, { label: "소개 이력" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <IntroductionHistory searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function IntroductionHistory({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdminPage(ADMIN_PAGE.INTRODUCE);

  const params   = await searchParams;
  const type     = pick(params.type, SEARCH_TYPES.map((t) => t.value), "member");
  const q        = parseQuery(params.q);
  const response = pick(params.response, RESPONSE_FILTER.map((f) => f.value), "all");
  const match    = pick(params.match, MATCH_FILTER.map((f) => f.value), "all");
  const sort     = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const result   = await listIntroductionHistory({
    searchType:  type,
    q,
    response:    response === "all" ? null : (response as IntroResponse),
    matchedOnly: match === "matched",
    sort,
    page:        parsePage(params.page),
    size:        PAGE_SIZE,
  });
  const filters = { type, q, sort, response, match };

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <i className="ti ti-search me-2 text-primary" />
            검색
          </h3>
        </div>
        <div className="card-body">
          <SearchForm
            action="/admin/introductions"
            searchTypes={[...SEARCH_TYPES]}
            type={type}
            q={q}
            placeholder="이름을 입력해 주세요"
            filters={[
              { name: "response", label: "회원의 응답", value: response, options: RESPONSE_FILTER, select: true },
              { name: "match",    label: "매칭",        value: match,    options: MATCH_FILTER,    select: true, hint: MATCH_HINT },
            ]}
            sort={sort === "newest" ? undefined : sort}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">소개 이력 <span className="text-secondary fw-normal">총 {result.total}건</span></h3>
          <div className="card-actions d-flex justify-content-end">
            <SortSelect action="/admin/introductions" value={sort} options={SORT_FILTER} />
          </div>
        </div>
        {result.items.length === 0 ? (
          <div className="card-body">
            <EmptyState title="소개 이력이 없어요" message={q === "" ? undefined : "검색어를 바꾸거나 초기화해 보세요."} />
          </div>
        ) : (
          <IntroHistoryTable items={result.items} />
        )}
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/introductions${buildQuery({ ...filters, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
