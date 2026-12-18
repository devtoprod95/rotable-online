import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPage, EmptyState, Pagination, TableSkeleton } from "@/shared/components/admin/ui";
import { BulkAutoSuspendButton } from "@/features/member/components/AutoSuspendSetting";
import { BulkStatusButton } from "@/features/member/components/BulkStatusButton";
import { BulkPushButton } from "@/features/push/components/BulkPushButton";
import { GrantButton, GrantSelectionProvider, MemberCheck, SelectAllCheck } from "@/features/payment/components/GrantSelection";
import { DummyMembersCard } from "@/features/member/components/DummyMembersCard";
import { MemberPhotoPreview } from "@/features/member/components/MemberPhotoPreview";
import { AdminPhoneCopy } from "@/features/member/components/AdminPhoneCopy";
import { GenderBadge } from "@/features/member/components/GenderBadge";
import { MemberStatusWithReason } from "@/features/member/components/MemberStatusWithReason";
import { MemberSearch, type FilterGroup } from "@/features/member/components/MemberSearch";
import { SortSelect } from "@/shared/components/admin/SortSelect";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { MEMBER_STATUS, type Gender, type MemberStatus } from "@/features/member/domain/member-options";
import { PAGE_SIZE, buildQuery, parsePage, parseQuery, pick } from "@/shared/lib/pagination";
import { listMembersForAdmin } from "@/features/member/server/repository";
import { listPlans } from "@/features/payment/server/repository";
import { canAccess, requireAdminPage } from "@/features/admin/server/admin-session";
import { HintTip } from "@/shared/components/admin/HintTip";
import { AUTO_SUSPEND_HINT } from "@/features/member/domain/member-options";
import { INTRO_NEEDED_HINT } from "@/features/introduction/domain/introduction-rules";
import { STATUS_FILTER, SORT_FILTER, INTRO_FILTER, QUOTA_FILTER, AGE_FILTER, PICKED_FILTER, HOLD_FILTER, PREF_KEY_FILTER, REAPPLY_FILTER, REJOIN_FILTER, TICKETS_FILTER, JOINED_FILTER, LOGIN_FILTER, RISK_FILTER, QUICK_FILTERS, GENDER_FILTER, REGION_FILTER } from "@/features/member/components/admin-member-filters";
import { MemberActivity, introAgo, MemberMobileInfo, MemberIntroInfo, MemberActions } from "@/features/member/components/AdminMemberRowParts";

export const metadata: Metadata = { title: "회원 관리" };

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
  const status  = pick(params.status, STATUS_FILTER.map((f) => f.value), "unsuspended");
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
    status:     status === "all" ? null : (status as MemberStatus | "unsuspended"),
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
    exemptOnly: risk === "exempt",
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
  const selectable = (status: MemberStatus): boolean =>
    canApprove ? status !== MEMBER_STATUS.WITHDRAWN : status === MEMBER_STATUS.ACTIVE || status === MEMBER_STATUS.PENDING;
  const pickable = members.filter((m) => selectable(m.status)).map((m) => m.id);
  const filters  = { q, sort, status, gender, region, intro, quota, age, reapply, rejoin, picked, pref: prefKey, hold, risk, tickets, plan, joined, login };
  // 상세 필터 항목(빠른 필터와 같은 주소 값). 첫 옵션이 기본값이다.
  const groups: FilterGroup[] = [
    { name: "status",  label: "상태",         options: STATUS_FILTER,   section: "기본 정보" },
    { name: "gender",  label: "성별",         options: GENDER_FILTER,   section: "기본 정보", outside: true }, // 빠른 필터(남자·여자)로 켠다
    { name: "age",     label: "연령대",       options: AGE_FILTER,      section: "기본 정보" },
    { name: "region",  label: "지역",         options: REGION_FILTER,   section: "기본 정보" },
    { name: "intro",   label: "소개 필요",    options: INTRO_FILTER,    section: "이용 현황" },
    { name: "quota",   label: "남은 소개",    options: QUOTA_FILTER,    section: "이용 현황" },
    { name: "tickets", label: "보유 매칭권",  options: TICKETS_FILTER,  section: "이용 현황" },
    { name: "plan",    label: "소개권",       options: PLAN_FILTER,     section: "이용 현황" },
    { name: "hold",    label: "매칭권 미구매", options: HOLD_FILTER,    section: "이용 현황" },
    { name: "risk",    label: "자동 정지",    options: RISK_FILTER,     section: "이용 현황" },
    { name: "joined",  label: "가입일",       options: JOINED_FILTER,   section: "활동" },
    { name: "login",   label: "최근 로그인",  options: LOGIN_FILTER,    section: "활동" },
    { name: "reapply", label: "재승인 요청",  options: REAPPLY_FILTER,  section: "활동" },
    { name: "rejoin",  label: "재가입",       options: REJOIN_FILTER,   section: "활동" },
    { name: "picked",  label: "선호 선택",    options: PICKED_FILTER,   section: "선호" },
    { name: "pref",    label: "선호 조건",    options: PREF_KEY_FILTER, section: "선호" },
  ];
  const values = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)]));

  return (
    <GrantSelectionProvider plans={plans.map((p) => ({ id: p.id, name: p.name, profileCount: p.profileCount, unlimited: p.unlimited }))}>
    <div className="d-flex flex-column gap-3">
      {process.env.NODE_ENV !== "production" || admin.isSuper ? <DummyMembersCard plans={plans} /> : null}
      <MemberSearch action="/admin/members" values={values} groups={groups} quick={QUICK_FILTERS} />

      <div className="card">
        {/* PC: 제목 오른쪽에 [상태 변경] [지급하기] [정렬]. 모바일: 제목 아래에 일괄 작업을 두 개씩, 정렬은 한 줄 전체 */}
        <div className="card-header adm-list-head">
          <h3 className="card-title">회원 목록 <span className="text-secondary fw-normal">{result.total}명</span></h3>
          <div className="adm-list-actions">
            {canApprove ? (
              <BulkStatusButton
                members={members.map(({ id, status }) => ({ id, status }))}
                plans={plans.map((p) => ({ id: p.id, name: p.name, profileCount: p.profileCount, unlimited: p.unlimited }))}
              />
            ) : null}
            {canApprove ? <BulkAutoSuspendButton /> : null}
            {admin.isSuper ? <BulkPushButton /> : null}
            {canGrant ? <GrantButton /> : null}
            <div className="adm-list-sort"><SortSelect action="/admin/members" value={sort} options={SORT_FILTER} /></div>
          </div>
        </div>
        <div className="card-body border-bottom py-0 d-flex flex-wrap gap-3 small adm-member-hints">
          <HintTip text={INTRO_NEEDED_HINT}><i className="ti ti-help-circle me-1" aria-hidden="true" />소개 필요</HintTip>
          <HintTip text={AUTO_SUSPEND_HINT}><i className="ti ti-help-circle me-1" aria-hidden="true" />자동 정지 면제</HintTip>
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
                  {canGrant || canApprove ? <SelectAllCheck ids={pickable}>No</SelectAllCheck> : "No"}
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
                    <MemberStatusWithReason status={m.status} suspendReason={m.suspendReason} />
                    {m.autoSuspendExempt ? <HintTip text={AUTO_SUSPEND_HINT}><span className="badge bg-blue-lt">자동 정지 면제</span></HintTip> : null}
                    {m.reapplied ? <span className="badge bg-blue-lt ms-1">재요청</span> : null}
                    {m.rejoined ? <span className="badge bg-purple-lt ms-1">재가입</span> : null}
                    {m.status === MEMBER_STATUS.ACTIVE ? <div className="text-secondary small">선호 기본 {m.prefPickLimit}개</div> : null}
                  </td>
                  <td><MemberActions member={m} canIntroduce={canIntroduce} canGrant={canGrant} canApprove={canApprove} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 좁은 화면에서는 표 대신 카드 목록으로 보여 준다 */}
        <div className="list-group list-group-flush d-xl-none">
          {(canGrant || canApprove) && pickable.length > 0 ? (
            <label className="list-group-item d-flex align-items-center gap-2 mb-0 cursor-pointer">
              <SelectAllCheck ids={pickable} />
              이 페이지 전체 선택
            </label>
          ) : null}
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
                <div className="flex-fill adm-member-info" style={{ minWidth: 0 }}>
                  <div className="d-flex align-items-center flex-wrap gap-1">
                    <GenderBadge gender={m.gender} />
                    <span className="fw-bold text-truncate">{m.name}</span>
                    <MemberStatusWithReason status={m.status} suspendReason={m.suspendReason} />
                    {m.autoSuspendExempt ? <HintTip text={AUTO_SUSPEND_HINT}><span className="badge bg-blue-lt">자동 정지 면제</span></HintTip> : null}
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
              <MemberActions member={m} canIntroduce={canIntroduce} canGrant={canGrant} canApprove={canApprove} />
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
