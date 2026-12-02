import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { ClickableRow } from "@/components/admin/ClickableRow";
import { DummyMembersCard } from "@/components/admin/DummyMembersCard";
import { ImpersonateButton } from "@/components/admin/ImpersonateButton";
import { MemberIntroductionButton } from "@/components/admin/MemberIntroductionButton";
import { MemberStatusBadge } from "@/components/admin/MemberStatusBadge";
import { SearchForm } from "@/components/admin/SearchForm";
import { SortSelect } from "@/components/admin/SortSelect";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { GENDER_OPTIONS, MEMBER_STATUS, MEMBER_STATUS_LABEL, REGION_OPTIONS, SELECTABLE_MEMBER_STATUSES, type Gender, type MemberStatus } from "@/domain/member-options";
import { formatDateTime } from "@/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/lib/pagination";
import { listMembersForAdmin, type MemberSort } from "@/server/repositories/member";
import { listPlans } from "@/server/repositories/payment";
import { canAccess, requireAdminPage } from "@/server/services/admin-session";

export const metadata: Metadata = { title: "회원 관리" };

const SEARCH_TYPES = [
  { value: "name",  label: "이름" },
  { value: "phone", label: "휴대폰 번호" },
] as const;

/** 상태 필터. 첫 항목(전체)이 기본값이다. */
const STATUS_FILTER: { value: string; label: string }[] = [
  { value: "all", label: "전체" },
  ...SELECTABLE_MEMBER_STATUSES.map((status) => ({ value: status, label: MEMBER_STATUS_LABEL[status] })),
];

/** 정렬. 첫 항목(가입 최신순)이 기본값이다. */
const SORT_FILTER: { value: MemberSort; label: string }[] = [
  { value: "newest", label: "가입 최신순" },
  { value: "oldest", label: "가입 오래된순" },
  { value: "name",   label: "이름순" },
  { value: "login",  label: "최근 로그인순" },
];

/** 대행 로그인은 회원 화면에 들어갈 수 있는 회원(정지·탈퇴 제외)만 된다. */
const canImpersonate = (status: MemberStatus): boolean => status !== MEMBER_STATUS.SUSPENDED && status !== MEMBER_STATUS.WITHDRAWN;

const GENDER_FILTER = [{ value: "all", label: "전체" }, ...GENDER_OPTIONS.map((g) => ({ value: g.value, label: g.label }))];
const REGION_FILTER = [{ value: "all", label: "전체" }, ...REGION_OPTIONS.map((r) => ({ value: r, label: r }))];

function MemberActivity({ createdAt, lastLoginAt }: { createdAt: Date; lastLoginAt: Date | null }) {
  return (
    <div className="text-secondary small">
      <div>가입 {formatDateTime(createdAt)}</div>
      <div>최근 로그인 {lastLoginAt ? formatDateTime(lastLoginAt) : "기록 없음"}</div>
    </div>
  );
}

function MemberActions({ member, canIntroduce }: { member: { id: number; name: string; status: MemberStatus }; canIntroduce: boolean }) {
  if (!canImpersonate(member.status)) return null;

  return (
    <div className="d-flex flex-wrap align-items-center justify-content-end justify-content-md-start gap-2 mt-2 mt-md-0">
      {canIntroduce && member.status === MEMBER_STATUS.ACTIVE ? <MemberIntroductionButton memberId={member.id} memberName={member.name} /> : null}
      <ImpersonateButton memberId={member.id} />
    </div>
  );
}

export default function AdminMembersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <AdminPage title="회원 관리" breadcrumb={[{ label: "회원" }, { label: "회원 관리" }]}>
      <Suspense fallback={<TableSkeleton />}>
        <MemberList searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

async function MemberList({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin        = await requireAdminPage(ADMIN_PAGE.MEMBERS);
  const canIntroduce = canAccess(admin, ADMIN_PAGE.INTRODUCE);

  const params  = await searchParams;
  const type    = pick(params.type, SEARCH_TYPES.map((t) => t.value), "name");
  const q       = parseQuery(params.q);
  const sort    = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const status  = pick(params.status, STATUS_FILTER.map((f) => f.value), "all");
  const gender  = pick(params.gender, GENDER_FILTER.map((f) => f.value), "all");
  const region  = pick(params.region, REGION_FILTER.map((f) => f.value), "all");
  const result  = await listMembersForAdmin({
    searchType: type,
    q,
    sort,
    status:     status === "all" ? null : (status as MemberStatus),
    gender:     gender === "all" ? null : (gender as Gender),
    region:     region === "all" ? null : region,
    page:       parsePage(params.page),
    size:       PAGE_SIZE,
  });
  const members = result.items;
  const filters = { type, q, sort, status, gender, region };

  return (
    <div className="d-flex flex-column gap-3">
      {process.env.NODE_ENV !== "production" ? <DummyMembersCard plans={await listPlans()} /> : null}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <i className="ti ti-search me-2 text-primary" />
            검색
          </h3>
        </div>
        <div className="card-body">
          <SearchForm
            action="/admin/members"
            searchTypes={[...SEARCH_TYPES]}
            type={type}
            q={q}
            placeholder="검색어를 입력해 주세요"
            filters={[
              { name: "status", label: "상태", value: status, options: STATUS_FILTER },
              { name: "gender", label: "성별", value: gender, options: GENDER_FILTER },
              { name: "region", label: "지역", value: region, options: REGION_FILTER },
            ]}
            sort={sort === "newest" ? undefined : sort}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">회원 목록</h3>
          <div className="card-actions d-flex justify-content-end">
            <SortSelect action="/admin/members" value={sort} options={SORT_FILTER} />
          </div>
        </div>
      {members.length === 0 ? (
        <div className="card-body">
          <EmptyState title="해당하는 회원이 없어요" message={q === "" ? undefined : "검색어를 바꾸거나 초기화해 보세요."} />
        </div>
      ) : (
        <>
        <div className="table-responsive d-none d-md-block">
          <table className="table table-hover table-vcenter card-table">
            <thead>
              <tr>
                <th>회원</th>
                <th>성별 · 출생</th>
                <th>지역</th>
                <th>휴대폰</th>
                <th>가입일 · 최근 로그인</th>
                <th>상태</th>
                <th>작업</th>
                <th className="w-1" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <ClickableRow key={m.id} href={`/admin/members/${m.id}`}>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <span
                        className="avatar"
                        style={m.facePhotoId ? { backgroundImage: `url(/api/photos/${m.facePhotoId})` } : undefined}
                      >
                        {m.facePhotoId ? null : m.name.slice(0, 1)}
                      </span>
                      <span className="fw-bold">{m.name}</span>
                    </div>
                  </td>
                  <td className="text-secondary">
                    {m.gender === "M" ? "남" : "여"} · {m.birthYear}년생
                  </td>
                  <td className="text-secondary">{m.region}</td>
                  <td className="text-secondary">{m.phone}</td>
                  <td><MemberActivity createdAt={m.createdAt} lastLoginAt={m.lastLoginAt} /></td>
                  <td>
                    <MemberStatusBadge status={m.status} />
                    {m.reapplied ? <span className="badge bg-blue-lt ms-1">재요청</span> : null}
                    {m.status === MEMBER_STATUS.ACTIVE ? <div className="text-secondary small">선호 기본 {m.prefPickLimit}개</div> : null}
                  </td>
                  <td><MemberActions member={m} canIntroduce={canIntroduce} /></td>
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
          {members.map((m) => (
            <div key={m.id} className="list-group-item">
              <div className="d-flex align-items-center gap-3">
                <Link href={`/admin/members/${m.id}`} className="d-flex align-items-center gap-3 flex-fill text-reset text-decoration-none" style={{ minWidth: 0 }}>
                  <span className="avatar avatar-md" style={m.facePhotoId ? { backgroundImage: `url(/api/photos/${m.facePhotoId})` } : undefined}>
                    {m.facePhotoId ? null : m.name.slice(0, 1)}
                  </span>
                  <div className="flex-fill" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-bold text-reset text-truncate">{m.name}</span>
                      <MemberStatusBadge status={m.status} />
                      {m.reapplied ? <span className="badge bg-blue-lt">재요청</span> : null}
                    </div>
                    <div className="text-secondary small">
                      {m.gender === "M" ? "남" : "여"} · {m.birthYear}년생 · {m.region}
                    </div>
                    <div className="text-secondary small">{m.phone}</div>
                    <MemberActivity createdAt={m.createdAt} lastLoginAt={m.lastLoginAt} />
                  </div>
                </Link>
                <i className="ti ti-chevron-right text-secondary" aria-hidden="true" />
              </div>
              <MemberActions member={m} canIntroduce={canIntroduce} />
            </div>
          ))}
        </div>
        </>
      )}
      <Pagination page={result.page} total={result.total} size={result.size} hrefFor={(n) => `/admin/members${buildQuery({ ...filters, page: n > 1 ? n : undefined })}`} />
    </div>
    </div>
  );
}
