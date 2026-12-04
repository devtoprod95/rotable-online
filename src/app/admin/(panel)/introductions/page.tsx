import type { Metadata } from "next";
import { Suspense } from "react";
import { IntroHistoryLegend } from "@/features/introduction/components/IntroHistoryLegend";
import { IntroHistoryTable } from "@/features/introduction/components/IntroHistoryTable";
import { MemberSearch, type FilterGroup, type QuickFilter } from "@/features/member/components/MemberSearch";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { INTRO_RESPONSE, INTRO_RESPONSE_LABEL, INTRO_RETURN, INTRO_RETURN_LABEL, type IntroResponse, type IntroReturn } from "@/features/payment/domain/payment";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/shared/lib/pagination";
import { listIntroductionHistory } from "@/features/introduction/server/repository";
import { requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "소개 이력" };

const SCOPE_FILTER = [
  { value: "any",    label: "둘 다" },
  { value: "member", label: "받은 회원" },
  { value: "target", label: "상대" },
];

const RESPONSE_FILTER = [
  { value: "all", label: "전체" },
  ...Object.values(INTRO_RESPONSE).map((value) => ({ value: value as string, label: INTRO_RESPONSE_LABEL[value] })),
];

const MATCH_FILTER = [
  { value: "all",     label: "전체" },
  { value: "matched", label: "매칭 성사만" },
];

const RETURNED_FILTER = [
  { value: "all", label: "전체" },
  { value: "no",  label: "반환 안 됨" },
  ...Object.values(INTRO_RETURN).map((value) => ({ value: value as string, label: `반환 · ${INTRO_RETURN_LABEL[value]}` })),
];

const SOURCE_FILTER = [
  { value: "all",   label: "전체" },
  { value: "admin", label: "운영진 소개" },
  { value: "reply", label: "매칭 희망에 답함" },
];

const PERIOD_FILTER = [
  { value: "all", label: "전체" },
  { value: "0",   label: "오늘" },
  { value: "7",   label: "7일 안" },
  { value: "30",  label: "30일 안" },
];

const SORT_FILTER = [
  { value: "newest", label: "최신순" },
  { value: "oldest", label: "오래된순" },
] as const;

/** 상세 필터(첫 옵션이 기본값). 빠른 필터와 같은 주소 값을 쓴다. */
const GROUPS: FilterGroup[] = [
  { name: "scope",    label: "검색 대상",   options: SCOPE_FILTER,    section: "검색" },
  { name: "response", label: "받은 회원의 답", options: RESPONSE_FILTER, section: "응답·결과" },
  { name: "match",    label: "매칭",        options: MATCH_FILTER,    section: "응답·결과" },
  { name: "returned", label: "소개 수 반환", options: RETURNED_FILTER, section: "응답·결과" },
  { name: "source",   label: "생긴 방법",   options: SOURCE_FILTER,   section: "소개" },
  { name: "period",   label: "소개 일시",   options: PERIOD_FILTER,   section: "소개" },
];

const QUICK: QuickFilter[] = [
  { name: "response", value: INTRO_RESPONSE.NONE, label: "답 대기",   icon: "clock" },
  { name: "response", value: INTRO_RESPONSE.OK,   label: "매칭 희망", icon: "heart" },
  { name: "response", value: INTRO_RESPONSE.PASS, label: "패스",      icon: "x" },
  { name: "match",    value: "matched",           label: "매칭 성사", icon: "hearts" },
  { name: "returned", value: "no_reply",          label: "무응답 반환", icon: "clock-x" },
  { name: "period",   value: "0",                 label: "오늘 소개", icon: "calendar" },
];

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
  const q        = parseQuery(params.q);
  const scope    = pick(params.scope, SCOPE_FILTER.map((f) => f.value), "any");
  const response = pick(params.response, RESPONSE_FILTER.map((f) => f.value), "all");
  const match    = pick(params.match, MATCH_FILTER.map((f) => f.value), "all");
  const returned = pick(params.returned, RETURNED_FILTER.map((f) => f.value), "all");
  const source   = pick(params.source, SOURCE_FILTER.map((f) => f.value), "all");
  const period   = pick(params.period, PERIOD_FILTER.map((f) => f.value), "all");
  const sort     = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const result   = await listIntroductionHistory({
    searchType:  scope as "any" | "member" | "target",
    q,
    response:    response === "all" ? null : (response as IntroResponse),
    matchedOnly: match === "matched",
    returned:    returned as "all" | "no" | IntroReturn,
    source:      source as "all" | "admin" | "reply",
    sinceDays:   period === "all" ? null : Number(period),
    sort,
    page:        parsePage(params.page),
    size:        PAGE_SIZE,
  });
  const filters = { q, scope, sort, response, match, returned, source, period };
  const values  = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== "").map(([k, v]) => [k, String(v)]));
  // 번호(No): 최신순이면 가장 최근 소개가 가장 큰 번호(내림차순), 오래된순이면 1부터.
  const offset  = (result.page - 1) * result.size;
  const rowNo   = (index: number): number => (sort === "newest" ? result.total - offset - index : offset + index + 1);

  return (
    <div className="d-flex flex-column gap-3">
      <MemberSearch action="/admin/introductions" values={values} groups={GROUPS} quick={QUICK} placeholder="회원 이름 · 휴대폰 · #회원번호 (여러 명은 쉼표로)" />

      <div className="card">
        <div className="card-header adm-list-head">
          <h3 className="card-title">소개 이력 <span className="text-secondary fw-normal">총 {result.total}건</span><IntroHistoryLegend /></h3>
          <div className="adm-list-actions">
            <div className="adm-list-sort"><SortSelect action="/admin/introductions" value={sort} options={SORT_FILTER} /></div>
          </div>
        </div>
        {result.items.length === 0 ? (
          <div className="card-body">
            <EmptyState title="소개 이력이 없어요" message={q === "" ? undefined : "검색어를 바꾸거나 초기화해 보세요."} />
          </div>
        ) : (
          <IntroHistoryTable items={result.items} rowNo={rowNo} />
        )}
        <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/introductions${buildQuery({ ...filters, page: n > 1 ? n : undefined })}`} />
      </div>
    </div>
  );
}
