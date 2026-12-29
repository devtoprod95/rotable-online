import "server-only";
import { MEMBER_STATUS, birthYearOfKoreanAge, type Gender, type MemberStatus, type PhotoKind } from "@/features/member/domain/member-options";
import { needsIntroduction, type SuspensionCause } from "@/features/introduction/domain/introduction-rules";
import type { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { prisma } from "@/shared/server/prisma";
import type { MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { findAtRiskMemberIds, findMatchTicketHolds, getSuspensionDeadlines } from "@/features/introduction/server/repository";
import { computeQuotas, findMemberIdsWithMatchTickets, findPrefPickLimits, getCurrentPlans, getMatchTicketBalances, type MemberQuota } from "@/features/payment/server/repository";
import { searchTermWhere, splitSearchTerms } from "@/features/member/server/member-search";

/** 관리자 회원 목록(검색·필터·정렬)과 대시보드 집계. */

// ───────────────────────── 관리자용 ─────────────────────────

export interface AdminMemberSummary {
  id:            number;
  phone:         string;
  name:          string;
  gender:        Gender;
  birthYear:     number;
  region:        string;
  autoSuspendExempt: boolean;
  status:        MemberStatus;
  suspendReason: string; // 정지 사유(member_accounts.suspend_reason). 정지 상태일 때만 채운다. 빈 문자열 = 표시 안 함
  prefPickLimit: number;
  createdAt:     Date;
  lastLoginAt:   Date | null;
  lastActiveAt:  Date;
  suspendedAt:   Date | null; // 정지한 시각
  photos:        { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서. 목록은 첫 사진만 미리 보여 주고 누르면 모두 보여 준다
  reapplied:     boolean; // 승인 거절 뒤 재승인을 요청한 심사 대기 회원
  rejoined:      boolean; // 탈퇴했다가 같은 휴대폰 번호로 다시 가입한 회원(저장하지 않고 member_withdrawals 의 번호로 판정, findRejoinedPhones)
}

/**
 * 재가입 판정의 원본. 탈퇴하면 계정 번호가 w+id 로 바뀌고 원래 번호는 member_withdrawals.phone 에만 남으므로,
 * 지금 계정의 번호가 거기에 있으면 재가입이다. 별도 컬럼에 저장하지 않는다(보관 기한이 지나 행이 지워지면 재가입 표시도 사라진다).
 */
export async function findRejoinedPhones(phones: string[]): Promise<Set<string>> {
  if (phones.length === 0) {
    return new Set();
  }

  const rows = await prisma.memberWithdrawal.findMany({ where: { phone: { in: phones } }, select: { phone: true } });

  return new Set(rows.map((r) => r.phone));
}

const ADMIN_MEMBER_INCLUDE = {
  profile: true,
  photos:  { where: { kind: { in: ["face", "style"] } }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] },
} satisfies Prisma.MemberAccountInclude;

/** 회원 목록 정렬 (기본 newest). login 은 마지막 로그인이 최근인 순(로그인한 적 없는 회원은 맨 뒤). */
export type MemberSort = "newest" | "oldest" | "name" | "login" | "score" | "intro";

/** 연령대 필터(20대=만 20~29 에 해당하는 출생년). 한국식 나이(올해 - 출생년)가 아니라 올해 - 출생년 그대로 쓴다(소개 화면의 나이와 같다). */
export type MemberAgeGroup = "all" | "20" | "30" | "40" | "50";

export interface MemberListQuery {
  sort:       MemberSort;
  q:          string;           // 이름·휴대폰·#회원번호를 섞어 여러 개(쉼표·공백으로 구분). 항목마다 모양으로 구분한다(searchTermWhere)
  status:     MemberStatus | "unsuspended" | null; // unsuspended = 정지 회원만 뺀다. null = 전체
  gender:     Gender | null;
  region:     string | null;    // 시·도(REGION_OPTIONS)
  ageGroup:   MemberAgeGroup;
  reapplied:  boolean;          // 승인 거절 뒤 재승인을 요청한 회원만
  rejoined:   boolean;          // 탈퇴 뒤 같은 번호로 재가입한 회원만
  intro:      "all" | "needed"; // needed = 소개 필요(needsIntroduction: 승인 완료 · 남은 소개 수 있음 · 마지막 소개 후 간격이 지남)
  quota:      "all" | "has" | "none"; // 남은 소개 수가 있는 회원 / 없는 회원
  picked:     "all" | "yes" | "no"; // 선호 조건을 저장한 회원(0개 포함) / 결제했는데 아직 저장하지 않은 회원(판정은 getPrefPickState, 회원 화면과 같다)
  prefKey:    string | null;        // 이 항목(PREF_ITEMS 의 key)을 중요 선호 조건으로 고른 회원만
  ticketHold: boolean;              // 매칭권 미구매로 묶인 회원만(src/features/payment/domain/match-ticket.ts)
  exemptOnly?: boolean;
  atRisk:     boolean;              // 정지 예정(매칭권 미구매 또는 무응답 기한 진행 중)인 회원만(findAtRiskMemberIds)
  tickets:    "all" | "has" | "none"; // 보유 매칭권이 있는 / 없는 회원
  plan:       "all" | "none" | number; // 이 소개권(ticket_plans.id)을 받은 적 있는 회원 / 소개권을 받은 적 없는 회원
  joinedDays: number | null;        // 최근 N일 안에 가입한 회원만
  login:      "all" | "today" | "7" | "30" | "inactive"; // 최근 로그인: 오늘·7일·30일 안 / inactive = 30일 넘게 로그인 안 함(기록 없음 포함)
  page:       number;
  size:       number;
}

/** 목록의 소개 정보. 원본은 computeQuotas(payment.ts)와 match_score_entries 의 합계(member_accounts.match_score)다. */
export interface AdminMemberListItem extends AdminMemberSummary {
  score:       number;
  remaining:   number;                 // 남은 소개 수
  lastIntroAt: Date | null;            // 마지막으로 소개받은 시각. NULL = 소개받은 적 없음
  needsIntro:  boolean;                // 매칭권 미구매로 묶였거나 선호 조건 저장 전이면 false(소개할 수 없다)
  picksUnsaved: boolean;               // 남은 소개가 있는데 회원이 선호 조건을 아직 저장하지 않음(저장해야 소개 필요가 된다)
  ticketHold:  MatchTicketHold | null; // 매칭권 미구매. 묶이지 않았으면 null
  suspension:  { at: Date; cause: SuspensionCause } | null; // 정지 예정(원인·시각). 없으면 null(getSuspensionDeadlines)
  matchTickets: number;                // 보유 매칭권
  planName:    string | null;          // 지금 쓰는 소개권 이름. 없으면 null
}

/** intro(마지막 소개 오래된순)는 소개 정보를 계산한 뒤 코드에서 정렬하므로 여기에는 없다(같은 시각·소개 없음끼리는 가입 오래된순). */
const MEMBER_ORDER: Record<Exclude<MemberSort, "intro">, Prisma.MemberAccountOrderByWithRelationInput[]> = {
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  oldest: [{ createdAt: "asc" }, { id: "asc" }],
  name:   [{ profile: { name: "asc" } }, { id: "asc" }],
  login:  [{ lastLoginAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
  score:  [{ matchScore: "desc" }, { id: "desc" }],
};

const AGE_RANGE: Record<Exclude<MemberAgeGroup, "all">, [number, number]> = { "20": [20, 29], "30": [30, 39], "40": [40, 49], "50": [50, 150] };

/** 가입한 회원 목록(검색·필터·정렬·쪽 나누기). 쪽이 범위를 넘으면 마지막 쪽으로 맞춘다. */
export async function listMembersForAdmin(query: MemberListQuery): Promise<Paged<AdminMemberListItem>> {
  const now = new Date();
  const and: Prisma.MemberAccountWhereInput[] = [{ profile: { isNot: null } }];

  if (query.status === "unsuspended") {
    and.push({ status: { not: MEMBER_STATUS.SUSPENDED } });
  } else if (query.status !== null) {
    and.push({ status: query.status });
  }

  // 쉼표·공백·줄바꿈으로 나눈 검색어 여러 개 중 하나라도 맞으면 찾는다(여러 명을 한 번에 검색).
  const terms = splitSearchTerms(query.q);

  if (terms.length > 0) {
    and.push({ OR: terms.map(searchTermWhere) });
  }

  if (query.gender !== null) {
    and.push({ profile: { is: { gender: query.gender } } });
  }

  if (query.region !== null) {
    and.push({ profile: { is: { region: query.region } } });
  }

  if (query.ageGroup !== "all") {
    const [from, to] = AGE_RANGE[query.ageGroup];
    and.push({ profile: { is: { birthYear: { gte: birthYearOfKoreanAge(now.getFullYear(), to), lte: birthYearOfKoreanAge(now.getFullYear(), from) } } } });
  }

  if (query.reapplied) {
    and.push({ reappliedAt: { not: null } });
  }

  if (query.rejoined) {
    const withdrawn = await prisma.memberWithdrawal.findMany({ select: { phone: true } });
    and.push({ phone: { in: withdrawn.map((w) => w.phone) } });
  }


  if (query.ticketHold) {
    and.push({ id: { in: [...(await findMatchTicketHolds(null)).keys()].map(BigInt) } });
  }

  if (query.exemptOnly) {
    and.push({ autoSuspendExempt: true });
  }
  if (query.atRisk) {
    and.push({ id: { in: [...(await findAtRiskMemberIds())].map(BigInt) } });
  }

  if (query.tickets !== "all") {
    const ids = [...(await findMemberIdsWithMatchTickets())].map(BigInt);
    and.push(query.tickets === "has" ? { id: { in: ids } } : { id: { notIn: ids } });
  }

  if (query.plan !== "all") {
    const confirmedPlan = { kind: "plan", status: "confirmed" } as const;
    and.push(query.plan === "none" ? { tickets: { none: confirmedPlan } } : { tickets: { some: { ...confirmedPlan, planId: query.plan } } });
  }

  if (query.joinedDays !== null) {
    and.push({ createdAt: { gte: new Date(now.getTime() - query.joinedDays * 86_400_000) } });
  }

  if (query.login !== "all") {
    const since = query.login === "today" ? new Date(new Date(now).setHours(0, 0, 0, 0)) : new Date(now.getTime() - (query.login === "7" ? 7 : 30) * 86_400_000);
    and.push(query.login === "inactive" ? { OR: [{ lastLoginAt: null }, { lastLoginAt: { lt: since } }] } : { lastLoginAt: { gte: since } });
  }

  // 선호 조건 필터: 저장된 행을 그대로 세지 않고, 회원 화면과 같은 판정(getPrefPickState)으로 거른다.
  // "상관없음"으로 바꾼 조건은 고른 것으로 보지 않는다. 저장했는가(0개 저장 포함)로 나눈다.
  if (query.picked !== "all" || query.prefKey !== null) {
    const { getPrefPickStates } = await import("@/features/member/server/member-prefs"); // member-prefs 가 이 파일을 불러서, 순환을 피하려고 쓸 때 불러온다
    const pool                  = await prisma.memberAccount.findMany({ where: { AND: [...and, { status: MEMBER_STATUS.ACTIVE }] }, select: { id: true } });
    const byId                  = await getPrefPickStates(pool.map((r) => Number(r.id))); // 회원 수와 관계없이 쿼리 몇 번으로 판정한다
    const states                = pool.map((r) => ({ id: r.id, state: byId.get(Number(r.id)) ?? null }));
    const matched              = states.filter(({ state }) => {
      if (state === null || state.base === 0) {
        return false;
      }
      if (query.picked === "yes" && !state.saved) {
        return false;
      }
      if (query.picked === "no" && (state.saved || !state.paid)) {
        return false; // 저장 전 = 소개권 결제가 확인됐는데 선호 조건을 아직 저장하지 않음(소개할 수 없다)
      }

      return query.prefKey === null || state.picks.includes(query.prefKey);
    });
    and.push({ id: { in: matched.map((m) => m.id) } });
  }

  const where: Prisma.MemberAccountWhereInput = { AND: and };

  // 소개 정보(남은 소개 수·마지막 소개)로 거르거나 정렬할 때는 조건에 맞는 회원 전체의 소개 정보를 계산한 뒤 코드에서 거르고 쪽을 자른다.
  // 그렇지 않으면 DB 에서 바로 쪽을 자르고, 그 쪽의 회원만 소개 정보를 계산한다.
  const byIntro = query.intro === "needed" || query.quota !== "all" || query.sort === "intro";
  let total: number;
  let page:  number;
  let rows:  Prisma.MemberAccountGetPayload<{ include: typeof ADMIN_MEMBER_INCLUDE }>[];
  let stats: Map<number, MemberQuota>;

  if (byIntro) {
    const all     = await prisma.memberAccount.findMany({ where, select: { id: true, status: true, prefPicksSavedAt: true }, orderBy: MEMBER_ORDER[query.sort === "intro" ? "oldest" : query.sort] });
    const allStat = await computeQuotas(prisma, all.map((r) => Number(r.id)));
    const allHeld = query.intro === "needed" ? await findMatchTicketHolds(null) : new Map<number, MatchTicketHold>();
    const matched = all
      .map((r) => ({ id: Number(r.id), status: r.status, saved: r.prefPicksSavedAt !== null, q: allStat.get(Number(r.id))! }))
      .filter((r) => (query.intro !== "needed" || (!allHeld.has(r.id) && needsIntroduction({ status: r.status, ...r.q, picksSaved: r.saved }, now))) && (query.quota === "all" || (query.quota === "has") === (r.q.remaining > 0)));

    if (query.sort === "intro") {
      matched.sort((a, b) => (a.q.lastIntroAt?.getTime() ?? 0) - (b.q.lastIntroAt?.getTime() ?? 0)); // 소개받은 적 없는 회원이 맨 앞. 같으면 위의 가입 오래된순 유지
    }

    total = matched.length;
    page  = clampPage(query.page, total, query.size);

    const pageIds = matched.slice((page - 1) * query.size, page * query.size).map((r) => r.id);
    const found   = await prisma.memberAccount.findMany({ where: { id: { in: pageIds } }, include: ADMIN_MEMBER_INCLUDE });
    rows          = pageIds.flatMap((id) => found.filter((f) => Number(f.id) === id));
    stats         = allStat;
  } else {
    total = await prisma.memberAccount.count({ where });
    page  = clampPage(query.page, total, query.size);
    rows  = await prisma.memberAccount.findMany({
      where,
      include: ADMIN_MEMBER_INCLUDE,
      orderBy: MEMBER_ORDER[query.sort as Exclude<MemberSort, "intro">],
      skip:    (page - 1) * query.size,
      take:    query.size,
    });
    stats = await computeQuotas(prisma, rows.map((r) => Number(r.id)));
  }

  const rowIds = rows.map((r) => Number(r.id));
  const [rejoinedPhones, holds, suspensions, balances, plans, pickLimits] = await Promise.all([
    findRejoinedPhones(rows.map((r) => r.phone)),
    findMatchTicketHolds(rowIds),
    getSuspensionDeadlines(rowIds),
    getMatchTicketBalances(rowIds),
    getCurrentPlans(rowIds), // 한 쪽의 회원을 한 번에(회원마다 조회하면 연결 대기로 느려진다)
    findPrefPickLimits(rowIds),
  ]);
  const items = rows.flatMap((row) =>
    row.profile
      ? [{
          id:            Number(row.id),
          phone:         row.phone,
          name:          row.profile.name,
          gender:        row.profile.gender as Gender,
          birthYear:     row.profile.birthYear,
          region:        row.profile.region,
          autoSuspendExempt: row.autoSuspendExempt,
          status:        row.status as MemberStatus,
          suspendReason: row.status === MEMBER_STATUS.SUSPENDED ? row.suspendReason : "",
          prefPickLimit: pickLimits.get(Number(row.id)) ?? 1,
          createdAt:     row.createdAt,
          lastLoginAt:   row.lastLoginAt,
          lastActiveAt:  row.lastActiveAt,
          suspendedAt:   row.suspendedAt,
          photos:        row.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
          reapplied:     row.reappliedAt !== null,
          rejoined:      rejoinedPhones.has(row.phone),
          score:         row.matchScore,
          remaining:     stats.get(Number(row.id))?.remaining ?? 0,
          lastIntroAt:   stats.get(Number(row.id))?.lastIntroAt ?? null,
          needsIntro:    !holds.has(Number(row.id)) && needsIntroduction({ status: row.status, remaining: stats.get(Number(row.id))?.remaining ?? 0, lastIntroAt: stats.get(Number(row.id))?.lastIntroAt ?? null, picksSaved: row.prefPicksSavedAt !== null }, now),
          picksUnsaved:  row.status === MEMBER_STATUS.ACTIVE && (stats.get(Number(row.id))?.remaining ?? 0) > 0 && row.prefPicksSavedAt === null,
          ticketHold:    holds.get(Number(row.id)) ?? null,
          suspension:    suspensions.get(Number(row.id)) ?? null,
          matchTickets:  balances.get(Number(row.id)) ?? 0,
          planName:      plans.get(Number(row.id)) ?? null,
        }]
      : [],
  );

  return { items, total, page, size: query.size };
}

/** 관리자 대시보드용. 상태별 회원 수. */
export async function countMembersByStatus(): Promise<Record<MemberStatus, number>> {
  const rows   = await prisma.memberAccount.groupBy({ by: ["status"], _count: { _all: true } });
  const counts: Record<MemberStatus, number> = { pending: 0, active: 0, rejected: 0, suspended: 0, withdrawn: 0 };

  for (const row of rows) {
    counts[row.status as MemberStatus] = row._count._all;
  }

  return counts;
}

/**
 * 대시보드의 "처리할 일" 숫자. 따로 저장하지 않고 회원 목록 필터(listMembersForAdmin)의 결과 수를 그대로 쓴다.
 * 그래서 대시보드 숫자와 카드를 눌러 가는 목록(?intro=needed · ?reapply=yes)의 건수가 늘 같다.
 */
const COUNT_BASE: MemberListQuery = {
  sort: "newest", q: "", status: null, gender: null, region: null, ageGroup: "all", reapplied: false, rejoined: false, intro: "all", quota: "all", picked: "all",
  prefKey: null, ticketHold: false, atRisk: false, tickets: "all", plan: "all", joinedDays: null, login: "all", page: 1, size: 1,
};

/** 대시보드의 재가입 회원 수(탈퇴 뒤 같은 번호로 다시 가입). 회원 목록의 재가입 필터(?rejoin=yes)와 같은 결과 수를 쓴다. */
export async function countRejoinedMembers(): Promise<number> {
  return (await listMembersForAdmin({ ...COUNT_BASE, rejoined: true })).total;
}

export async function countMemberTodos(): Promise<{ introNeeded: number; reapplied: number }> {
  const base = COUNT_BASE;
  const [introNeeded, reapplied] = await Promise.all([
    listMembersForAdmin({ ...base, intro: "needed" }),
    listMembersForAdmin({ ...base, reapplied: true }),
  ]);

  return { introNeeded: introNeeded.total, reapplied: reapplied.total };
}
