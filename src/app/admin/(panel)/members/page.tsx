import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/components/admin/ui";
import { BulkStatusButton } from "@/components/admin/BulkStatusButton";
import { GrantButton, GrantSelectionProvider, MemberCheck, SelectAllCheck } from "@/components/admin/GrantSelection";
import { DummyMembersCard } from "@/components/admin/DummyMembersCard";
import { ImpersonateButton } from "@/components/admin/ImpersonateButton";
import { MemberIntroductionButton } from "@/components/admin/MemberIntroductionButton";
import { MemberPhotoPreview } from "@/components/admin/MemberPhotoPreview";
import { MemberStatusBadge } from "@/components/admin/MemberStatusBadge";
import { SearchForm } from "@/components/admin/SearchForm";
import { SortSelect } from "@/components/admin/SortSelect";
import { ADMIN_PAGE } from "@/domain/admin-pages";
import { INTRO_NEEDED_HINT } from "@/domain/introduction-rules";
import { HintTip } from "@/components/admin/HintTip";
import { GENDER_OPTIONS, MEMBER_STATUS, MEMBER_STATUS_LABEL, REGION_OPTIONS, SELECTABLE_MEMBER_STATUSES, type Gender, type MemberStatus } from "@/domain/member-options";
import { MatchTicketHoldBadge } from "@/components/admin/MatchTicketHoldBadge";
import type { MatchTicketHold } from "@/domain/match-ticket";
import { PREF_ITEMS } from "@/domain/pref-items";
import { formatDateTime } from "@/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/lib/pagination";
import { listMembersForAdmin, type MemberAgeGroup, type MemberSort } from "@/server/repositories/member";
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
  { value: "intro",  label: "마지막 소개 오래된순" },
  { value: "score",  label: "점수 높은순" },
];

/** 소개 필요: 승인 완료 · 남은 소개 수 있음 · 마지막 소개로부터 이틀(INTRO_INTERVAL_HOURS)이 지남. 소개받은 적 없으면 바로 대상이다. */
const INTRO_FILTER = [
  { value: "all",    label: "전체" },
  { value: "needed", label: "소개 필요" },
];

const QUOTA_FILTER = [
  { value: "all",  label: "전체" },
  { value: "has",  label: "남은 소개 있음" },
  { value: "none", label: "남은 소개 없음" },
];

const AGE_FILTER: { value: MemberAgeGroup; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "20",  label: "20대" },
  { value: "30",  label: "30대" },
  { value: "40",  label: "40대" },
  { value: "50",  label: "50대 이상" },
];

/** 중요 선호 조건을 골랐는가. 결제는 했는데 고르지 않아 소개를 못 받는 회원을 찾을 때 쓴다. */
const PICKED_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "고름" },
  { value: "no",  label: "아직 안 고름" },
];

/** 매칭권 미구매로 묶인 회원만. */
const HOLD_FILTER = [
  { value: "all",  label: "전체" },
  { value: "held", label: "매칭권 미구매" },
];

/** 이 항목을 중요 선호 조건으로 고른 회원. 항목 목록의 원본은 PREF_ITEMS. */
const PREF_KEY_FILTER = [{ value: "all", label: "전체" }, ...PREF_ITEMS.map((item) => ({ value: item.key, label: item.label }))];

const REAPPLY_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "재요청만" },
];

/** 대행 로그인은 회원 화면에 들어갈 수 있는 회원(정지·탈퇴 제외)만 된다. */
const canImpersonate = (status: MemberStatus): boolean => status !== MEMBER_STATUS.SUSPENDED && status !== MEMBER_STATUS.WITHDRAWN;

const GENDER_FILTER = [{ value: "all", label: "전체" }, ...GENDER_OPTIONS.map((g) => ({ value: g.value, label: g.label }))];
const REGION_FILTER = [{ value: "all", label: "전체" }, ...REGION_OPTIONS.map((r) => ({ value: r, label: r }))];

function MemberActivity({ createdAt, lastLoginAt, lastActiveAt }: { createdAt: Date; lastLoginAt: Date | null; lastActiveAt: Date }) {
  return (
    <div className="text-secondary small">
      <div>가입 {formatDateTime(createdAt)}</div>
      <div>최근 로그인 {lastLoginAt ? formatDateTime(lastLoginAt) : "기록 없음"}</div>
      <div>최근 활동 {formatDateTime(lastActiveAt)}</div>
    </div>
  );
}

/** 성별을 색 배지로 보여 준다(남 파랑, 여 분홍). */
function GenderBadge({ gender }: { gender: Gender }) {
  return <span className={"badge " + (gender === "M" ? "bg-blue-lt" : "bg-pink-lt")}>{gender === "M" ? "남" : "여"}</span>;
}

/** 마지막 소개 표시. 소개받은 적이 없으면 "소개 없음". 승인 완료 회원만 보여 준다. */
function MemberIntroInfo({ member, now }: { member: { status: MemberStatus; remaining: number; lastIntroAt: Date | null; needsIntro: boolean; score: number; ticketHold: MatchTicketHold | null }; now: Date }) {
  if (member.status !== MEMBER_STATUS.ACTIVE) {
    return <span className="text-secondary">-</span>;
  }

  const hours = member.lastIntroAt === null ? null : Math.floor((now.getTime() - member.lastIntroAt.getTime()) / 3_600_000);
  const ago   = hours === null ? "소개 없음" : hours < 24 ? `${hours}시간 전` : `${Math.floor(hours / 24)}일 전`;

  return (
    <div className="small">
      <div className="text-secondary">마지막 소개 {ago}</div>
      <div className="text-secondary">남은 소개 {member.remaining} · 점수 {member.score}</div>
      {member.needsIntro ? <HintTip text={INTRO_NEEDED_HINT}><span className="badge bg-orange-lt">소개 필요</span></HintTip> : null}
      <MatchTicketHoldBadge hold={member.ticketHold} />
    </div>
  );
}

function MemberActions({ member, canIntroduce }: { member: { id: number; name: string; status: MemberStatus; ticketHold: MatchTicketHold | null }; canIntroduce: boolean }) {
  const manage = canImpersonate(member.status);

  return (
    <div className="adm-btn-grid">
      <Link href={`/admin/members/${member.id}`} className="btn btn-primary btn-sm text-nowrap">
        <i className="ti ti-edit me-1" aria-hidden="true" />수정
      </Link>
      {manage && canIntroduce && member.status === MEMBER_STATUS.ACTIVE && member.ticketHold === null ? <MemberIntroductionButton memberId={member.id} memberName={member.name} /> : null}
      {manage && canIntroduce ? (
        <Link href={`/admin/members/${member.id}/history`} className="btn btn-outline-secondary btn-sm text-nowrap">
          <i className="ti ti-history me-1" aria-hidden="true" />소개·매칭 이력
        </Link>
      ) : null}
      {manage ? <ImpersonateButton memberId={member.id} /> : null}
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
  const canGrant     = canAccess(admin, ADMIN_PAGE.PAYMENTS);
  const canApprove   = canAccess(admin, ADMIN_PAGE.MEMBER_APPROVE);

  const params  = await searchParams;
  const type    = pick(params.type, SEARCH_TYPES.map((t) => t.value), "name");
  const q       = parseQuery(params.q);
  const sort    = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const status  = pick(params.status, STATUS_FILTER.map((f) => f.value), "all");
  const gender  = pick(params.gender, GENDER_FILTER.map((f) => f.value), "all");
  const region  = pick(params.region, REGION_FILTER.map((f) => f.value), "all");
  const intro   = pick(params.intro, INTRO_FILTER.map((f) => f.value), "all");
  const quota   = pick(params.quota, QUOTA_FILTER.map((f) => f.value), "all");
  const age     = pick(params.age, AGE_FILTER.map((f) => f.value), "all");
  const reapply = pick(params.reapply, REAPPLY_FILTER.map((f) => f.value), "all");
  const picked  = pick(params.picked, PICKED_FILTER.map((f) => f.value), "all");
  const prefKey = pick(params.pref, PREF_KEY_FILTER.map((f) => f.value), "all");
  const hold    = pick(params.hold, HOLD_FILTER.map((f) => f.value), "all");
  const now     = new Date();
  const result  = await listMembersForAdmin({
    searchType: type,
    q,
    sort,
    status:     status === "all" ? null : (status as MemberStatus),
    gender:     gender === "all" ? null : (gender as Gender),
    region:     region === "all" ? null : region,
    ageGroup:   age,
    reapplied:  reapply === "yes",
    intro:      intro as "all" | "needed",
    quota:      quota as "all" | "has" | "none",
    picked:     picked as "all" | "yes" | "no",
    prefKey:    prefKey === "all" ? null : prefKey,
    ticketHold: hold === "held",
    page:       parsePage(params.page),
    size:       PAGE_SIZE,
  });
  const members  = result.items;
  const plans    = await listPlans();
  // 번호(No): 가입 최신순이면 가장 최근 가입이 가장 큰 번호가 되도록 내림차순, 그 밖의 정렬은 보이는 순서대로 오름차순.
  const offset   = (result.page - 1) * result.size;
  const rowNo    = (index: number): number => (sort === "newest" ? result.total - offset - index : offset + index + 1);
  const selectable = (status: MemberStatus): boolean => status === MEMBER_STATUS.ACTIVE || status === MEMBER_STATUS.PENDING; // 지급·승인 대상: 승인 완료(지급), 심사 대기(지급·승인)
  const pickable = members.filter((m) => selectable(m.status)).map((m) => m.id);
  const filters  = { type, q, sort, status, gender, region, intro, quota, age, reapply, picked, pref: prefKey, hold };

  return (
    <GrantSelectionProvider plans={plans.map((p) => ({ id: p.id, name: p.name, profileCount: p.profileCount }))}>
    <div className="d-flex flex-column gap-3">
      {process.env.NODE_ENV !== "production" || admin.isSuper ? <DummyMembersCard plans={plans} /> : null}
      <SearchForm
        action="/admin/members"
        searchTypes={[...SEARCH_TYPES]}
        type={type}
        q={q}
        placeholder="검색어 (여러 명은 쉼표·띄어쓰기로 구분)"
        filters={[
          { name: "status",  label: "상태",        value: status,  options: STATUS_FILTER,   select: true },
          { name: "gender",  label: "성별",        value: gender,  options: GENDER_FILTER,   select: true },
          { name: "region",  label: "지역",        value: region,  options: REGION_FILTER,   select: true },
          { name: "age",     label: "연령대",      value: age,     options: AGE_FILTER,      select: true },
          { name: "intro",   label: "소개 필요",   value: intro,   options: INTRO_FILTER,    select: true, hint: INTRO_NEEDED_HINT },
          { name: "quota",   label: "남은 소개",   value: quota,   options: QUOTA_FILTER,    select: true },
          { name: "picked",  label: "선호 선택",   value: picked,  options: PICKED_FILTER,   select: true },
          { name: "pref",    label: "중요 조건",   value: prefKey, options: PREF_KEY_FILTER, select: true },
          { name: "hold",    label: "매칭권",      value: hold,    options: HOLD_FILTER,     select: true },
          { name: "reapply", label: "재승인 요청", value: reapply, options: REAPPLY_FILTER,  select: true },
        ]}
        sort={sort === "newest" ? undefined : sort}
      />

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">회원 목록</h3>
          <div className="card-actions d-flex justify-content-end align-items-center gap-2">
            {canApprove ? <BulkStatusButton plans={plans.map((p) => ({ id: p.id, name: p.name, profileCount: p.profileCount }))} /> : null}
            {canGrant ? <GrantButton /> : null}
            <SortSelect action="/admin/members" value={sort} options={SORT_FILTER} />
          </div>
        </div>
      {members.length === 0 ? (
        <div className="card-body">
          <EmptyState title="해당하는 회원이 없어요" message={q === "" ? undefined : "검색어를 바꾸거나 초기화해 보세요."} />
        </div>
      ) : (
        <>
        <div className="d-none d-xl-block">
          {/* 표가 카드 폭에 맞게 줄바꿈되도록 가로 스크롤 틀(table-responsive)을 쓰지 않는다. 좁은 화면(xl 미만)은 아래 카드 목록을 쓴다. */}
          <table className="table table-hover table-vcenter card-table adm-members-table">
            <thead>
              <tr>
                <th className="w-1 text-center align-middle">
                  <div className="d-flex flex-column align-items-center gap-1">
                    No
                    {canGrant || canApprove ? <SelectAllCheck ids={pickable} /> : null}
                  </div>
                </th>
                <th>회원</th>
                <th>휴대폰 · 활동</th>
                <th>소개</th>
                <th>상태</th>
                <th>작업</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m, index) => (
                <tr key={m.id}>
                  <td className="text-secondary text-center align-middle">
                    {canGrant || canApprove ? <MemberCheck id={m.id} name={m.name} disabled={!selectable(m.status)}>{rowNo(index)}</MemberCheck> : rowNo(index)}
                  </td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <MemberPhotoPreview name={m.name} photos={m.photos} />
                      <div>
                        <div className="d-flex align-items-center gap-2">
                          <GenderBadge gender={m.gender} />
                          <span className="fw-bold">{m.name}</span>
                        </div>
                        <div className="text-secondary small">{m.birthYear}년생 · {m.region}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="text-secondary">{m.phone}</div>
                    <MemberActivity createdAt={m.createdAt} lastLoginAt={m.lastLoginAt} lastActiveAt={m.lastActiveAt} />
                  </td>
                  <td><MemberIntroInfo member={m} now={now} /></td>
                  <td>
                    <MemberStatusBadge status={m.status} />
                    {m.reapplied ? <span className="badge bg-blue-lt ms-1">재요청</span> : null}
                    {m.status === MEMBER_STATUS.ACTIVE ? <div className="text-secondary small">선호 기본 {m.prefPickLimit}개</div> : null}
                  </td>
                  <td><MemberActions member={m} canIntroduce={canIntroduce} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 좁은 화면에서는 표 대신 카드 목록으로 보여 준다 */}
        <div className="list-group list-group-flush d-xl-none">
          {members.map((m, index) => (
            <div key={m.id} className="list-group-item">
              <div className="d-flex align-items-start gap-3">
                {canGrant || canApprove ? <span className="pt-1"><MemberCheck id={m.id} name={m.name} disabled={!selectable(m.status)} /></span> : null}
                <MemberPhotoPreview name={m.name} photos={m.photos} />
                <Link href={`/admin/members/${m.id}`} className="d-flex align-items-start gap-2 flex-fill text-reset text-decoration-none" style={{ minWidth: 0 }}>
                  <div className="flex-fill" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center flex-wrap gap-1">
                      <span className="text-secondary small">No.{rowNo(index)}</span>
                      <GenderBadge gender={m.gender} />
                      <span className="fw-bold text-reset text-truncate">{m.name}</span>
                      <MemberStatusBadge status={m.status} />
                      {m.reapplied ? <span className="badge bg-blue-lt">재요청</span> : null}
                    </div>
                    <div className="text-secondary small">
                      {m.birthYear}년생 · {m.region}
                    </div>
                    <div className="text-secondary small">{m.phone}</div>
                    <MemberActivity createdAt={m.createdAt} lastLoginAt={m.lastLoginAt} lastActiveAt={m.lastActiveAt} />
                    {m.status === MEMBER_STATUS.ACTIVE ? <MemberIntroInfo member={m} now={now} /> : null}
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
    </GrantSelectionProvider>
  );
}
