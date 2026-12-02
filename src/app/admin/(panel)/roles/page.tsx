import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccessChip, AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { ClickableRow } from "@/components/admin/ClickableRow";
import { SearchForm } from "@/components/admin/SearchForm";
import { SortSelect } from "@/components/admin/SortSelect";
import { GRANTABLE_PAGES } from "@/domain/admin-pages";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/lib/pagination";
import { listRolesPaged, type RoleSort } from "@/server/repositories/admin";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "권한 관리" };

type Search = Promise<Record<string, string | undefined>>;

const SEARCH_TYPES = [
  { value: "displayName", label: "권한명" },
  { value: "name",        label: "역할 코드" },
] as const;

const SORTS: { value: RoleSort; label: string }[] = [
  { value: "system", label: "기본 권한 우선" },
  { value: "newest", label: "등록 최신순" },
  { value: "name",   label: "권한명순" },
];

export default function AdminRolesPage({ searchParams }: { searchParams: Search }) {
  return (
    <AdminPage title="권한" breadcrumb={[{ label: "관리자" }, { label: "권한" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <RoleList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function RoleList({ searchParams }: { searchParams: Search }) {
  await requireAdminPage("super");

  const params = await searchParams;
  const type   = pick(params.type, SEARCH_TYPES.map((t) => t.value), "displayName");
  const q      = parseQuery(params.q);
  const sort   = pick(params.sort, SORTS.map((s) => s.value), "system");
  const result = await listRolesPaged({ searchType: type, sort, q, page: parsePage(params.page), size: PAGE_SIZE });
  const roles  = result.items;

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
            action="/admin/roles"
            searchTypes={[...SEARCH_TYPES]}
            type={type}
            q={q}
            placeholder="검색어를 입력해 주세요"
            sort={sort === "system" ? undefined : sort}
          />
        </div>
      </div>

    <div className="card">
      <div className="card-header">
        <h3 className="card-title">권한별 접근 항목</h3>
        <div className="card-actions d-flex flex-wrap align-items-center justify-content-end gap-2">
          <SortSelect action="/admin/roles" value={sort} options={SORTS} />
          <Link href="/admin/roles/new" className="btn btn-outline-primary btn-sm">
            <i className="ti ti-plus me-1" />
            권한 추가
          </Link>
        </div>
      </div>
      {roles.length === 0 ? (
        <div className="card-body">
          <EmptyState title="해당하는 권한이 없어요" message={q === "" ? undefined : "검색어를 바꾸거나 초기화해 보세요."} />
        </div>
      ) : (
      <>
      <div className="table-responsive d-none d-md-block">
        <table className="table table-hover table-vcenter card-table">
          <thead>
            <tr>
              <th>권한명</th>
              <th>역할 코드</th>
              {GRANTABLE_PAGES.map((page) => (
                <th key={page.key} className="text-center">
                  {page.label}
                </th>
              ))}
              <th className="text-center">관리자 설정</th>
              <th>관리자</th>
              <th className="w-1" />
            </tr>
          </thead>
          <tbody>
            {roles.map((r) => (
              <ClickableRow key={r.id} href={`/admin/roles/${r.id}`}>
                <td className="fw-bold">
                  {r.displayName} {r.isSystem ? <span className="badge bg-secondary-lt ms-1">기본</span> : null}
                </td>
                <td className="text-secondary">{r.name}</td>
                {GRANTABLE_PAGES.map((page) => (
                  <td key={page.key} className="text-center">
                    <AccessChip label={r.isSystem || r.pages.includes(page.key) ? "허용" : "없음"} on={r.isSystem || r.pages.includes(page.key)} />
                  </td>
                ))}
                <td className="text-center">
                  <AccessChip label={r.isSystem ? "허용" : "없음"} on={r.isSystem} />
                </td>
                <td className="text-secondary">{r.adminCount}명</td>
                <td className="text-end text-secondary">
                  <i className="ti ti-chevron-right" />
                </td>
              </ClickableRow>
            ))}
          </tbody>
        </table>
      </div>

      {/* 좁은 화면에서는 표 대신 카드 목록으로 보여 준다 */}
      <div className="list-group list-group-flush d-md-none">
        {roles.map((r) => (
          <Link key={r.id} href={`/admin/roles/${r.id}`} className="list-group-item list-group-item-action">
            <div className="d-flex align-items-center gap-2">
              <span className="fw-bold text-reset">{r.displayName}</span>
              {r.isSystem ? <span className="badge bg-secondary-lt">기본</span> : null}
              <span className="text-secondary small ms-auto">관리자 {r.adminCount}명</span>
              <i className="ti ti-chevron-right text-secondary" />
            </div>
            <div className="text-secondary small mb-2">{r.name}</div>
            <div className="d-flex flex-wrap gap-2">
              {GRANTABLE_PAGES.map((page) => (
                <AccessChip key={page.key} label={page.label} on={r.isSystem || r.pages.includes(page.key)} />
              ))}
              <AccessChip label="관리자 설정" on={r.isSystem} />
            </div>
          </Link>
        ))}
      </div>
      </>
      )}
      <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/roles${buildQuery({ type, q, sort, page: n > 1 ? n : undefined })}`} />
    </div>
    </div>
  );
}
