import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AccessChip, AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { ClickableRow } from "@/components/admin/ClickableRow";
import { SearchForm } from "@/components/admin/SearchForm";
import { GRANTABLE_PAGES } from "@/domain/admin-pages";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/lib/pagination";
import { listRolesPaged } from "@/server/repositories/admin";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "권한 관리" };

type Search = Promise<Record<string, string | undefined>>;

const SEARCH_TYPES = [
  { value: "displayName", label: "권한명" },
  { value: "name",        label: "역할 코드" },
] as const;

export default function AdminRolesPage({ searchParams }: { searchParams: Search }) {
  return (
    <AdminPage
      title="권한"
      pretitle="관리자 · 권한"
      description="권한별로 접근할 수 있는 항목을 정해요."
      actions={
        <Link href="/admin/roles/new" className="btn btn-primary">
          <i className="ti ti-plus me-1" />
          권한 추가
        </Link>
      }
    >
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
  const result = await listRolesPaged({ searchType: type, q, page: parsePage(params.page), size: PAGE_SIZE });
  const roles  = result.items;

  return (
    <div className="d-flex flex-column gap-3">
      <div className="card">
        <div className="card-body">
          <SearchForm action="/admin/roles" searchTypes={[...SEARCH_TYPES]} type={type} q={q} placeholder="검색어를 입력해 주세요" />
        </div>
      </div>

    <div className="card">
      <div className="card-header">
        <h3 className="card-title">권한별 접근 항목</h3>
      </div>
      {roles.length === 0 ? (
        <div className="card-body">
          <EmptyState title="해당하는 권한이 없어요" message={q === "" ? undefined : "검색어를 바꾸거나 초기화해 보세요."} />
        </div>
      ) : (
      <div className="table-responsive">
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
      )}
      <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/roles${buildQuery({ type, q, page: n > 1 ? n : undefined })}`} />
    </div>
    </div>
  );
}
