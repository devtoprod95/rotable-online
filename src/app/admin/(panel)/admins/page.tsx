import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { ClickableRow } from "@/components/admin/ClickableRow";
import { SearchForm } from "@/components/admin/SearchForm";
import { SortSelect } from "@/components/admin/SortSelect";
import { formatDateTime } from "@/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/lib/pagination";
import { listAdmins, listRoles, type AdminSort } from "@/server/repositories/admin";
import { requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "관리자 목록" };

type Search = Promise<Record<string, string | undefined>>;

const SEARCH_TYPES = [
  { value: "username", label: "아이디" },
  { value: "name",     label: "이름" },
] as const;

/** 상태 필터. 첫 항목(전체)이 기본값이다. */
const ACTIVE_FILTER = [
  { value: "all",      label: "전체" },
  { value: "active",   label: "활성" },
  { value: "inactive", label: "정지" },
] as const;

/** 정렬. 첫 항목(등록 최신순)이 기본값이다. */
const SORT_FILTER: { value: AdminSort; label: string }[] = [
  { value: "newest", label: "등록 최신순" },
  { value: "oldest", label: "등록 오래된순" },
  { value: "name",   label: "이름순" },
  { value: "login",  label: "최근 로그인순" },
];

export default function AdminAdminsPage({ searchParams }: { searchParams: Search }) {
  return (
    <AdminPage title="관리자 목록" breadcrumb={[{ label: "관리자" }, { label: "관리자 목록" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <AdminList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function AdminList({ searchParams }: { searchParams: Search }) {
  await requireAdminPage("super");

  const params      = await searchParams;
  const roles       = await listRoles();
  const roleOptions = [{ value: "all", label: "전체" }, ...roles.map((r) => ({ value: String(r.id), label: r.displayName }))];
  const type        = pick(params.type, SEARCH_TYPES.map((t) => t.value), "username");
  const q           = parseQuery(params.q);
  const sort        = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const active      = pick(params.active, ACTIVE_FILTER.map((f) => f.value), "all");
  const role        = pick(params.role, roleOptions.map((o) => o.value), "all");
  const result      = await listAdmins({ searchType: type, sort, q, active, roleId: role === "all" ? null : Number(role), page: parsePage(params.page), size: PAGE_SIZE });
  const admins      = result.items;
  const filters     = { type, q, sort, active, role };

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
            action="/admin/admins"
            searchTypes={[...SEARCH_TYPES]}
            type={type}
            q={q}
            placeholder="검색어를 입력해 주세요"
            filters={[
              { name: "active", label: "상태", value: active, options: [...ACTIVE_FILTER] },
              { name: "role",   label: "권한", value: role,   options: roleOptions },
            ]}
            sort={sort === "newest" ? undefined : sort}
          />
        </div>
      </div>

    <div className="card">
      <div className="card-header">
        <h3 className="card-title">관리자 목록</h3>
        <div className="card-actions d-flex flex-wrap align-items-center justify-content-end gap-2">
          <SortSelect action="/admin/admins" value={sort} options={SORT_FILTER} />
          <Link href="/admin/admins/new" className="btn btn-outline-primary btn-sm">
            <i className="ti ti-plus me-1" />
            관리자 추가
          </Link>
        </div>
      </div>
      {admins.length === 0 ? (
        <div className="card-body">
          <EmptyState title="해당하는 관리자가 없어요" message={q === "" && active === "all" && role === "all" ? undefined : "검색 조건을 바꾸거나 초기화해 보세요."} />
        </div>
      ) : (
        <>
        <div className="table-responsive d-none d-md-block">
          <table className="table table-hover table-vcenter card-table">
            <thead>
              <tr>
                <th>이름</th>
                <th>아이디</th>
                <th>권한</th>
                <th>마지막 로그인</th>
                <th>상태</th>
                <th className="w-1" />
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <ClickableRow key={a.id} href={`/admin/admins/${a.id}`}>
                  <td className="fw-bold">{a.name}</td>
                  <td className="text-secondary">{a.username}</td>
                  <td>
                    {a.roleNames.length > 0 ? (
                      a.roleNames.map((r) => (
                        <span key={r} className="badge bg-blue-lt me-1">
                          {r}
                        </span>
                      ))
                    ) : (
                      <span className="text-secondary">없음</span>
                    )}
                  </td>
                  <td className="text-secondary">{a.lastLoginAt ? formatDateTime(a.lastLoginAt) : "없음"}</td>
                  <td>
                    <span className={"badge " + (a.isActive ? "bg-green-lt" : "bg-red-lt")}>{a.isActive ? "활성" : "정지"}</span>
                  </td>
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
          {admins.map((a) => (
            <Link key={a.id} href={`/admin/admins/${a.id}`} className="list-group-item list-group-item-action d-flex align-items-center gap-3">
              <span className="adm-me-avatar" aria-hidden="true">
                {a.name.slice(0, 1)}
              </span>
              <div className="flex-fill" style={{ minWidth: 0 }}>
                <div className="d-flex align-items-center gap-2">
                  <span className="fw-bold text-reset text-truncate">{a.name}</span>
                  <span className={"badge " + (a.isActive ? "bg-green-lt" : "bg-red-lt")}>{a.isActive ? "활성" : "정지"}</span>
                </div>
                <div className="text-secondary small">{a.username}</div>
                <div className="text-secondary small">{a.roleNames.length > 0 ? a.roleNames.join(", ") : "권한 없음"}</div>
              </div>
              <i className="ti ti-chevron-right text-secondary" />
            </Link>
          ))}
        </div>
        </>
      )}
      <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/admins${buildQuery({ ...filters, page: n > 1 ? n : undefined })}`} />
    </div>
    </div>
  );
}
