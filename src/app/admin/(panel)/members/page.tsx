import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { BulkStatusButton } from "@/features/member/components/BulkStatusButton";
import { GrantButton, GrantSelectionProvider, MemberCheck, SelectAllCheck } from "@/features/payment/components/GrantSelection";
import { DummyMembersCard } from "@/features/member/components/DummyMembersCard";
import { MemberQuickView } from "@/features/member/components/MemberQuickView";
import { ImpersonateButton } from "@/features/auth/components/ImpersonateButton";
import { MemberIntroductionButton } from "@/features/introduction/components/MemberIntroductionButton";
import { MemberPhotoPreview } from "@/features/member/components/MemberPhotoPreview";
import { AdminPhoneCopy } from "@/features/member/components/AdminPhoneCopy";
import { GenderBadge } from "@/features/member/components/GenderBadge";
import { MemberStatusBadge } from "@/features/member/components/MemberStatusBadge";
import { MemberSearch, type FilterGroup, type QuickFilter } from "@/features/member/components/MemberSearch";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { INTRO_NEEDED_HINT, SUSPENSION_INFO, shortTimeLeft, type SuspensionCause } from "@/features/introduction/domain/introduction-rules";
import { HintTip } from "@/shared/components/admin/HintTip";
import { GENDER_OPTIONS, MEMBER_STATUS, MEMBER_STATUS_LABEL, REGION_OPTIONS, SELECTABLE_MEMBER_STATUSES, type Gender, type MemberStatus } from "@/features/member/domain/member-options";
import { MatchTicketHoldBadge } from "@/features/payment/components/MatchTicketHoldBadge";
import type { MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { PREF_ITEMS } from "@/features/member/domain/pref-items";
import { formatDateTime } from "@/shared/lib/format-date";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/shared/lib/pagination";
import { listMembersForAdmin, type MemberAgeGroup, type MemberSort } from "@/features/member/server/repository";
import { listPlans } from "@/features/payment/server/repository";
import { canAccess, requireAdminPage } from "@/features/admin/server/admin-session";

export const metadata: Metadata = { title: "회원 관리" };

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

/** 중요 조건 선택을 마쳤는가(회원 화면과 같은 판정). "아직 안 고름"은 결제는 했는데 고르지 않았거나, 조건을 바꿔 다시 골라야 해서 소개를 못 받는 회원이다. */
const PICKED_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "선택 마침" },
  { value: "no",  label: "아직 안 고름" },
];

/** 매칭권 미구매로 묶인 회원만. */
const HOLD_FILTER = [
  { value: "all",  label: "전체" },
  { value: "held", label: "묶인 회원만" },
];

/** 이 항목을 중요 선호 조건으로 고른 회원. 항목 목록의 원본은 PREF_ITEMS. */
const PREF_KEY_FILTER = [{ value: "all", label: "전체" }, ...PREF_ITEMS.map((item) => ({ value: item.key, label: item.label }))];

const REAPPLY_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "재요청만" },
];

const REJOIN_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "재가입만" },
];

const TICKETS_FILTER = [
  { value: "all",  label: "전체" },
  { value: "has",  label: "있음" },
  { value: "none", label: "없음" },
];

const JOINED_FILTER = [
  { value: "all", label: "전체" },
  { value: "7",   label: "7일 안" },
  { value: "30",  label: "30일 안" },
  { value: "90",  label: "90일 안" },
];

const LOGIN_FILTER = [
  { value: "all",      label: "전체" },
  { value: "today",    label: "오늘" },
  { value: "7",        label: "7일 안" },
  { value: "30",       label: "30일 안" },
  { value: "inactive", label: "30일 넘게 안 함" },
];

const RISK_FILTER = [
  { value: "all", label: "전체" },
  { value: "yes", label: "정지 예정" },
];

/** 빠른 필터(자주 쓰는 조건). 상세 필터와 같은 주소 값을 켜고 끈다. */
const QUICK_FILTERS: QuickFilter[] = [
  { name: "status",  value: MEMBER_STATUS.PENDING, label: "심사 대기",       icon: "hourglass" },
  { name: "reapply", value: "yes",                 label: "재승인 요청",     icon: "refresh" },
  { name: "intro",   value: "needed",              label: "소개 필요",       icon: "heart-handshake" },
  { name: "hold",    value: "held",                label: "매칭권 미구매",   icon: "ticket-off" },
  { name: "risk",    value: "yes",                 label: "정지 예정",       icon: "alarm" },
  { name: "picked",  value: "no",                  label: "선호 조건 미선택", icon: "list-check" },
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

type IntroInfoMember = { status: MemberStatus; remaining: number; lastIntroAt: Date | null; needsIntro: boolean; score: number; ticketHold: MatchTicketHold | null; suspension: { at: Date; cause: SuspensionCause } | null; matchTickets: number; planName: string | null };

/** 이용 요약 배지: 지금 이용권 · 남은 소개 · 보유 매칭권(0 이면 회색). PC 표와 모바일 카드가 같이 쓴다. */
function UsageBadges({ member }: { member: IntroInfoMember }) {
  return (
    <div className="d-flex flex-wrap gap-1">
      <span className="badge bg-blue-lt" title="지금 쓰는 이용권"><i className="ti ti-ticket me-1" aria-hidden="true" />{member.planName ?? "이용권 없음"}</span>
      <span className={`badge ${member.remaining > 0 ? "bg-green-lt" : "bg-secondary-lt"}`} title="남은 소개 수">소개 {member.remaining}</span>
      <span className={`badge ${member.matchTickets > 0 ? "bg-purple-lt" : "bg-secondary-lt"}`} title="보유 매칭권"><i className="ti ti-hearts me-1" aria-hidden="true" />매칭권 {member.matchTickets}</span>
    </div>
  );
}

/** 마지막 소개가 몇 시간·며칠 전인지. */
function introAgo(lastIntroAt: Date | null, now: Date): string {
  const hours = lastIntroAt === null ? null : Math.floor((now.getTime() - lastIntroAt.getTime()) / 3_600_000);

  return hours === null ? "소개 없음" : hours < 24 ? `${hours}시간 전` : `${Math.floor(hours / 24)}일 전`;
}

/**
 * 모바일 카드의 이용 정보. 말풍선(HintTip)은 터치에서 쓰기 어려우므로 쓰지 않고,
 * 정지 예정은 원인·남은 시간·정지 시각을 눈에 띄는 상자로 바로 보여 준다.
 */
function MemberMobileInfo({ member, now }: { member: IntroInfoMember; now: Date }) {
  const info = member.suspension ? SUSPENSION_INFO[member.suspension.cause] : null;

  return (
    <div className="d-flex flex-column gap-1 mt-2">
      {member.suspension && info ? (
        <div className="rounded bg-red-lt px-2 py-1 small">
          <b>⏰ {info.short}</b> · {shortTimeLeft(member.suspension.at, now)} 남음
          <div className="text-secondary">{formatDateTime(member.suspension.at)} 정지 예정</div>
        </div>
      ) : null}
      <UsageBadges member={member} />
      {member.needsIntro || showHold(member) ? (
        <div className="d-flex flex-wrap gap-1">
          {member.needsIntro ? <span className="badge bg-orange-lt">소개 필요</span> : null}
          {showHold(member) ? <MatchTicketHoldBadge hold={member.ticketHold} /> : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * 매칭권 미구매 배지를 따로 보일지. 미구매로 묶이면 정지 예정(원인 match_unpaid)도 함께 생기고 그 배지가 같은 이름("매칭권 미구매")에 남은 시간까지 보여 주므로,
 * 둘이 겹칠 때는 정지 예정 배지만 보인다(같은 상태가 두 번 보이지 않게).
 */
const showHold = (member: { ticketHold: MatchTicketHold | null; suspension: { cause: SuspensionCause } | null }): boolean =>
  member.ticketHold !== null && member.suspension?.cause !== "match_unpaid";

/** 정지 예정 배지: 원인과 남은 시간을 짧게 보여 주고, 마우스를 올리거나 누르면 정지 시각과 할 일을 보여 준다. */
function SuspensionBadge({ suspension, now }: { suspension: { at: Date; cause: SuspensionCause } | null; now: Date }) {
  if (suspension === null) {
    return null;
  }

  const info = SUSPENSION_INFO[suspension.cause];

  return (
    <HintTip text={`${formatDateTime(suspension.at)}에 정지 예정 · ${info.text}`}>
      <span className="badge bg-red-lt text-wrap text-start">⏰ {info.short} · {shortTimeLeft(suspension.at, now)}</span>
    </HintTip>
  );
}

/**
 * 소개·이용 정보. 승인 완료 회원만 보여 준다.
 * 한 줄 요약(이용권 · 남은 소개 · 매칭권)을 먼저 두고, 상태 배지(소개 필요 · 매칭권 미구매 · 정지 예정)를 그 아래에, 마지막 소개·점수는 작은 글씨로 둔다.
 */
function MemberIntroInfo({ member, now }: { member: IntroInfoMember; now: Date }) {
  if (member.status !== MEMBER_STATUS.ACTIVE) {
    return <span className="text-secondary">-</span>;
  }

  const ago = introAgo(member.lastIntroAt, now);

  return (
    <div className="d-flex flex-column gap-1 small">
      <UsageBadges member={member} />
      {member.needsIntro || member.ticketHold || member.suspension ? (
        <div className="d-flex flex-wrap gap-1">
          {member.needsIntro ? <HintTip text={INTRO_NEEDED_HINT}><span className="badge bg-orange-lt">소개 필요</span></HintTip> : null}
          {showHold(member) ? <MatchTicketHoldBadge hold={member.ticketHold} /> : null}
          <SuspensionBadge suspension={member.suspension} now={now} />
        </div>
      ) : null}
      <div className="text-secondary">마지막 소개 {ago} · 점수 {member.score}</div>
    </div>
  );
}

function MemberActions({ member, canIntroduce }: { member: { id: number; name: string; status: MemberStatus; ticketHold: MatchTicketHold | null }; canIntroduce: boolean }) {
  const manage    = canImpersonate(member.status);
  const quick     = member.status !== MEMBER_STATUS.WITHDRAWN;
  const intro     = manage && canIntroduce && member.status === MEMBER_STATUS.ACTIVE && member.ticketHold === null;
  // PC 에서는 버튼을 두 개씩 둔다. 짧은 버튼이 홀수면 마지막 하나가 한 줄을 다 써서 옆이 비지 않게 한다(글자가 긴 이력 버튼은 늘 맨 아래 한 줄).
  const shorts    = (quick ? 1 : 0) + 1 + (intro ? 1 : 0) + (manage ? 1 : 0);
  const lastWide  = shorts % 2 === 1;
  const wideClass = (isLast: boolean): string => (isLast && lastWide ? "adm-btn-wide" : "");

  return (
    <div className="adm-btn-grid">
      {quick ? <MemberQuickView memberId={member.id} /> : null}
      <Link href={`/admin/members/${member.id}`} className={`btn btn-primary btn-sm text-nowrap ${wideClass(!intro && !manage)}`}>
        <i className="ti ti-edit me-1" aria-hidden="true" />수정
      </Link>
      {intro ? <div className={wideClass(!manage)}><MemberIntroductionButton memberId={member.id} memberName={member.name} /></div> : null}
      {manage ? <div className={wideClass(true)}><ImpersonateButton memberId={member.id} /></div> : null}
      {manage && canIntroduce ? (
        <Link href={`/admin/members/${member.id}/history`} className="btn btn-outline-secondary btn-sm text-nowrap adm-btn-wide">
          <i className="ti ti-history me-1" aria-hidden="true" />소개·매칭 이력
        </Link>
      ) : null}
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
  const q       = parseQuery(params.q);
  const sort    = pick(params.sort, SORT_FILTER.map((f) => f.value), "newest");
  const status  = pick(params.status, STATUS_FILTER.map((f) => f.value), "all");
  const gender  = pick(params.gender, GENDER_FILTER.map((f) => f.value), "all");
  const region  = pick(params.region, REGION_FILTER.map((f) => f.value), "all");
  const intro   = pick(params.intro, INTRO_FILTER.map((f) => f.value), "all");
  const quota   = pick(params.quota, QUOTA_FILTER.map((f) => f.value), "all");
  const age     = pick(params.age, AGE_FILTER.map((f) => f.value), "all");
  const reapply = pick(params.reapply, REAPPLY_FILTER.map((f) => f.value), "all");
  const rejoin  = pick(params.rejoin, REJOIN_FILTER.map((f) => f.value), "all");
  const picked  = pick(params.picked, PICKED_FILTER.map((f) => f.value), "all");
  const prefKey = pick(params.pref, PREF_KEY_FILTER.map((f) => f.value), "all");
  const hold    = pick(params.hold, HOLD_FILTER.map((f) => f.value), "all");
  const risk    = pick(params.risk, RISK_FILTER.map((f) => f.value), "all");
  const tickets = pick(params.tickets, TICKETS_FILTER.map((f) => f.value), "all");
  const joined  = pick(params.joined, JOINED_FILTER.map((f) => f.value), "all");
  const login   = pick(params.login, LOGIN_FILTER.map((f) => f.value), "all");
  const plans   = await listPlans();
  const PLAN_FILTER = [{ value: "all", label: "전체" }, { value: "none", label: "받은 적 없음" }, ...plans.map((pl) => ({ value: String(pl.id), label: pl.name }))];
  const plan    = pick(params.plan, PLAN_FILTER.map((f) => f.value), "all");
  const now     = new Date();
  const result  = await listMembersForAdmin({
    q,
    sort,
    status:     status === "all" ? null : (status as MemberStatus),
    gender:     gender === "all" ? null : (gender as Gender),
    region:     region === "all" ? null : region,
    ageGroup:   age,
    reapplied:  reapply === "yes",
    rejoined:   rejoin === "yes",
    intro:      intro as "all" | "needed",
    quota:      quota as "all" | "has" | "none",
    picked:     picked as "all" | "yes" | "no",
    prefKey:    prefKey === "all" ? null : prefKey,
    ticketHold: hold === "held",
    atRisk:     risk === "yes",
    tickets:    tickets as "all" | "has" | "none",
    plan:       plan === "all" || plan === "none" ? plan : Number(plan),
    joinedDays: joined === "all" ? null : Number(joined),
    login:      login as "all" | "today" | "7" | "30" | "inactive",
    page:       parsePage(params.page),
    size:       PAGE_SIZE,
  });
  const members  = result.items;
  // 번호(No): 가입 최신순이면 가장 최근 가입이 가장 큰 번호가 되도록 내림차순, 그 밖의 정렬은 보이는 순서대로 오름차순.
  const offset   = (result.page - 1) * result.size;
  const rowNo    = (index: number): number => (sort === "newest" ? result.total - offset - index : offset + index + 1);
  const selectable = (status: MemberStatus): boolean => status === MEMBER_STATUS.ACTIVE || status === MEMBER_STATUS.PENDING; // 지급·승인 대상: 승인 완료(지급), 심사 대기(지급·승인)
  const pickable = members.filter((m) => selectable(m.status)).map((m) => m.id);
  const filters  = { q, sort, status, gender, region, intro, quota, age, reapply, rejoin, picked, pref: prefKey, hold, risk, tickets, plan, joined, login };
  // 상세 필터 항목(빠른 필터와 같은 주소 값). 첫 옵션이 기본값이다.
  const groups: FilterGroup[] = [
    { name: "status",  label: "상태",         options: STATUS_FILTER,   section: "기본 정보" },
    { name: "gender",  label: "성별",         options: GENDER_FILTER,   section: "기본 정보" },
    { name: "age",     label: "연령대",       options: AGE_FILTER,      section: "기본 정보" },
    { name: "region",  label: "지역",         options: REGION_FILTER,   section: "기본 정보" },
    { name: "intro",   label: "소개 필요",    options: INTRO_FILTER,    section: "이용 현황" },
    { name: "quota",   label: "남은 소개",    options: QUOTA_FILTER,    section: "이용 현황" },
    { name: "tickets", label: "보유 매칭권",  options: TICKETS_FILTER,  section: "이용 현황" },
    { name: "plan",    label: "이용권",       options: PLAN_FILTER,     section: "이용 현황" },
    { name: "hold",    label: "매칭권 미구매", options: HOLD_FILTER,    section: "이용 현황" },
    { name: "risk",    label: "정지 예정",    options: RISK_FILTER,     section: "이용 현황" },
    { name: "joined",  label: "가입일",       options: JOINED_FILTER,   section: "활동" },
    { name: "login",   label: "최근 로그인",  options: LOGIN_FILTER,    section: "활동" },
    { name: "reapply", label: "재승인 요청",  options: REAPPLY_FILTER,  section: "활동" },
    { name: "rejoin",  label: "재가입",       options: REJOIN_FILTER,   section: "활동" },
    { name: "picked",  label: "선호 선택",    options: PICKED_FILTER,   section: "선호" },
    { name: "pref",    label: "중요 조건",    options: PREF_KEY_FILTER, section: "선호" },
  ];
  const values = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));

  return (
    <GrantSelectionProvider plans={plans.map((p) => ({ id: p.id, name: p.name, profileCount: p.profileCount }))}>
    <div className="d-flex flex-column gap-3">
      {process.env.NODE_ENV !== "production" || admin.isSuper ? <DummyMembersCard plans={plans} /> : null}
      <MemberSearch action="/admin/members" values={values} groups={groups} quick={QUICK_FILTERS} />

      <div className="card">
        {/* PC: 제목 오른쪽에 [상태 변경] [지급하기] [정렬]. 모바일: 제목 아래에 버튼 두 개를 반씩, 정렬은 한 줄 전체 */}
        <div className="card-header adm-list-head">
          <h3 className="card-title">회원 목록 <span className="text-secondary fw-normal">{result.total}명</span></h3>
          <div className="adm-list-actions">
            {canApprove ? <BulkStatusButton plans={plans.map((p) => ({ id: p.id, name: p.name, profileCount: p.profileCount }))} /> : null}
            {canGrant ? <GrantButton /> : null}
            <div className="adm-list-sort"><SortSelect action="/admin/members" value={sort} options={SORT_FILTER} /></div>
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
                    <div><AdminPhoneCopy phone={m.phone} /></div>
                    <MemberActivity createdAt={m.createdAt} lastLoginAt={m.lastLoginAt} lastActiveAt={m.lastActiveAt} />
                  </td>
                  <td><MemberIntroInfo member={m} now={now} /></td>
                  <td>
                    <MemberStatusBadge status={m.status} />
                    {m.reapplied ? <span className="badge bg-blue-lt ms-1">재요청</span> : null}
                    {m.rejoined ? <span className="badge bg-purple-lt ms-1">재가입</span> : null}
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
              <div className="d-flex align-items-start gap-2">
                {canGrant || canApprove ? (
                  <span className="pt-1">
                    <MemberCheck id={m.id} name={m.name} disabled={!selectable(m.status)}><span className="small">{rowNo(index)}</span></MemberCheck>
                  </span>
                ) : <span className="text-secondary small pt-1">{rowNo(index)}</span>}
                <MemberPhotoPreview name={m.name} photos={m.photos} />
                {/* 카드를 눌러도 상세로 가지 않는다(상세는 아래 [수정] 버튼). 번호를 누르면 복사된다. */}
                <div className="flex-fill" style={{ minWidth: 0 }}>
                  <div className="d-flex align-items-center flex-wrap gap-1">
                    <GenderBadge gender={m.gender} />
                    <span className="fw-bold text-truncate">{m.name}</span>
                    <MemberStatusBadge status={m.status} />
                    {m.reapplied ? <span className="badge bg-blue-lt">재요청</span> : null}
                    {m.rejoined ? <span className="badge bg-purple-lt">재가입</span> : null}
                  </div>
                  <div className="text-secondary small">{m.birthYear}년생 · {m.region} · <AdminPhoneCopy phone={m.phone} /></div>
                  {m.status === MEMBER_STATUS.ACTIVE ? <MemberMobileInfo member={m} now={now} /> : null}
                </div>
              </div>
              {/* 자주 보지 않는 활동 정보는 접어 둔다 */}
              <details className="adm-m-more">
                <summary>활동 정보{m.status === MEMBER_STATUS.ACTIVE ? ` · 마지막 소개 ${introAgo(m.lastIntroAt, now)}` : ""}</summary>
                <MemberActivity createdAt={m.createdAt} lastLoginAt={m.lastLoginAt} lastActiveAt={m.lastActiveAt} />
                {m.status === MEMBER_STATUS.ACTIVE ? <div className="text-secondary small">점수 {m.score}</div> : null}
              </details>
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
