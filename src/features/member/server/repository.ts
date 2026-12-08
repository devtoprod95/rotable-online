import "server-only";
import { connection } from "next/server";
import { MEMBER_STATUS, WITHDRAWAL_KEEP_YEARS, withdrawalKeepUntil, type Gender, type MemberStatus, type PhotoKind } from "@/features/member/domain/member-options";
import { needsIntroduction, type SuspensionCause } from "@/features/introduction/domain/introduction-rules";
import { CONSENT_VERSION } from "@/features/auth/domain/consents";
import { normalizeVisibility, type VisibilityKey } from "@/features/member/domain/profile-visibility";
import type { MemberProfile, Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { getSchema, isUniqueViolation, prisma } from "@/shared/server/prisma";
import type { MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { closeIntroductionsWith, findAtRiskMemberIds, findMatchTicketHolds, getSuspensionDeadlines, suspendMembers } from "@/features/introduction/server/repository";
import { applyHeldTickets, computeQuotas, findMemberIdsWithMatchTickets, getCurrentPlan, getMatchTicketBalances, type MemberQuota } from "@/features/payment/server/repository";
import { searchTermWhere, splitSearchTerms } from "@/features/member/server/member-search";
import type { MemberEditInput } from "@/features/member/server/member-edit";
import type { MemberProfileForm } from "@/features/member/domain/member-profile-form";
import type { ParsedPreferences, ReapplyInput, SignupInput } from "@/features/auth/server/signup-validator";
import type { ProfileTexts } from "@/features/member/domain/profile-text-form";

/**
 * 회원 도메인 저장소(Prisma). 테이블명(member_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * DB 의 BigInt id 는 이 파일에서 number 로 바꿔 밖으로 내보낸다.
 */

export interface AccountRow {
  id:               number;
  phone:            string;
  passwordHash:     string;
  status:           MemberStatus;
  failedLoginCount: number;
  lockedUntil:      Date | null;
  suspendReason:    string; // 정지 사유. 빈 문자열=정지된 적 없음(로그인 안내에 보여 준다)
  suspendedAt:      Date | null; // 정지한 시각. NULL=정지된 적 없음
}

export interface SessionMember {
  id:           number;
  phone:        string;       // 사진 저장 경로(년도/월/휴대폰번호_…)에 쓴다
  name:         string;
  gender:       Gender;
  status:       MemberStatus;
  facePhotoId:  number | null; // 헤더 아바타용. 얼굴 사진 중 첫 번째
  rejectReason: string;        // 승인 거절 사유(status 가 rejected 일 때만 의미). 회원 홈에 보여 준다.
  reapplied:    boolean;       // 승인 거절 뒤 재승인을 요청해 다시 심사 대기 중인가
}

export interface PhotoToSave {
  kind:      PhotoKind;
  sortOrder: number;
  fileKey:   string;
  mime:      string;
  sizeBytes: number;
}

export const LOGIN_FAIL_LIMIT = 5;
export const LOGIN_LOCK_MINUTES = 10;

export async function findAccountByPhone(phone: string): Promise<AccountRow | null> {
  const row = await prisma.memberAccount.findUnique({ where: { phone } });

  return row
    ? {
        id:               Number(row.id),
        phone:            row.phone,
        passwordHash:     row.passwordHash,
        status:           row.status as MemberStatus,
        failedLoginCount: row.failedLoginCount,
        lockedUntil:      row.lockedUntil,
        suspendReason:    row.suspendReason,
        suspendedAt:      row.suspendedAt,
      }
    : null;
}

/** 로그인 실패를 1회 기록한다. 연속 실패가 한도에 닿으면 잠금 시각을 건다. */
export async function recordLoginFailure(id: number): Promise<void> {
  const { failedLoginCount } = await prisma.memberAccount.update({
    where:  { id },
    data:   { failedLoginCount: { increment: 1 } },
    select: { failedLoginCount: true },
  });

  if (failedLoginCount >= LOGIN_FAIL_LIMIT) {
    await prisma.memberAccount.update({
      where: { id },
      data:  { lockedUntil: new Date(Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000) },
    });
  }
}

export async function recordLoginSuccess(id: number): Promise<void> {
  await prisma.memberAccount.update({
    where: { id },
    data:  { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date(), lastActiveAt: new Date() },
  });
}

const ACTIVITY_INTERVAL_MS = 60 * 1000;

/** 최근 활동 시각을 지금으로 바꾼다. 마지막 기록이 1분 안이면 쓰지 않는다(화면·API 마다 쓰기가 생기지 않게). */
export async function touchMemberActivity(id: number): Promise<void> {
  const now = new Date();

  await prisma.memberAccount.updateMany({
    where: { id, lastActiveAt: { lt: new Date(now.getTime() - ACTIVITY_INTERVAL_MS) } },
    data:  { lastActiveAt: now },
  });
}

/** 프로필·선호 조건 입력(사진 파일 제외). */
export type ProfileInput = Omit<ReapplyInput, "facePhotos" | "stylePhotos" | "idPhotos" | "jobPhotos">;

/** 프로필·선호 조건 컬럼 값. 가입(create)과 승인 거절 뒤 재등록(update)이 같은 매핑을 쓴다. */
function profileData(input: ProfileInput) {
  return {
    name:           input.name,
    gender:         input.gender,
    birthYear:      input.birthYear,
    height:         input.height,
    job:            input.job,
    region:         input.region,
    regionDetail:   input.regionDetail,
    mbti:           input.mbti,
    isSmoker:       input.isSmoker,
    drinkFrequency: input.drinkFrequency,
    religion:       input.religion,
    hobbies:        input.hobbies,
    educationLevel: input.educationLevel,
    assetLevel:     input.assetLevel,
    incomeLevel:    input.incomeLevel,
    hasCar:         input.hasCar,
    ownsHome:       input.ownsHome,
    publicFields:   input.publicFields,
    personality:    input.personality,
    charm:          input.charm,
    idealType:      input.idealType,

    prefRegions:      input.prefRegions,
    prefSmoker:       input.prefSmoker,
    prefReligions:    input.prefReligions,
    prefCarRequired:  input.prefCarRequired,
    prefHomeRequired: input.prefHomeRequired,

    // 입력하지 않은 선호 조건(null)은 undefined 로 넘겨 컬럼을 빼고, DB 의 DEFAULT(= 제한 없음)가 들어가게 한다.
    // 기본값의 원본은 DB 한 곳이다. 코드에 같은 숫자를 복사하지 않는다.
    prefBirthYearMin: input.prefBirthYearMin ?? undefined,
    prefBirthYearMax: input.prefBirthYearMax ?? undefined,
    prefHeightMin:    input.prefHeightMin ?? undefined,
    prefHeightMax:    input.prefHeightMax ?? undefined,
    prefDrinkMax:     input.prefDrinkMax ?? undefined,
    prefEducationMin: input.prefEducationMin ?? undefined,
    prefEducationMax: input.prefEducationMax ?? undefined,
    prefAssetMin:     input.prefAssetMin ?? undefined,
    prefAssetMax:     input.prefAssetMax ?? undefined,
    prefIncomeMin:    input.prefIncomeMin ?? undefined,
    prefIncomeMax:    input.prefIncomeMax ?? undefined,
  };
}

/** 가입: 계정 + 프로필 + 동의 + 사진을 한 트랜잭션(중첩 create)으로 저장한다. 번호가 이미 있으면 "duplicate_phone". */
export async function createMember(
  input:        SignupInput,
  passwordHash: string,
  photos:       PhotoToSave[],
): Promise<{ id: number } | "duplicate_phone"> {
  try {
    const account = await prisma.memberAccount.create({
      data: {
        phone: input.phone,
        passwordHash,
        profile: { create: profileData(input) },
        consents: { create: input.consents.map((kind) => ({ kind, version: CONSENT_VERSION })) },
        photos:   { create: photos },
      },
      select: { id: true },
    });

    return { id: Number(account.id) };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return "duplicate_phone";
    }

    throw error;
  }
}

/**
 * 승인 완료 더미 회원이 함께 받는 데이터: 승인 때 정하는 선호 조건 기본 개수, 결제 완료된 이용권 주문 1건(추가 개수 포함), 고른 중요 선호 조건.
 * 실제 흐름과 같게 기본 개수는 member_accounts.pref_pick_limit, 추가 개수는 주문의 pick_count 에 저장한다.
 */
export interface DummyActiveData {
  prefPickLimit: number;
  plan:          { id: number; profileCount: number };
  pickCount:     number;
  amount:        number;
  picks:         string[];
}

/**
 * 로컬 개발용 더미 회원 한 명을 원하는 상태로 만든다(사진은 있으면 함께 저장). 번호가 이미 있으면 "duplicate_phone".
 * 상태별로 승인·거절 기록 컬럼도 실제 승인·거절 때와 같게 채운다. 운영에서는 호출하지 않는다(API 가 막는다).
 * 승인 완료(active)는 active 인자로 받은 이용권 주문(결제 완료)과 선호 선택까지 한 번에 만들어, 가입부터 선호 선택까지 마친 회원과 같은 상태가 된다.
 */
export async function insertDummyMember(
  phone:        string,
  passwordHash: string,
  status:       MemberStatus,
  profile:      ProfileInput,
  active:       DummyActiveData | null,
  photos:       PhotoToSave[],
  score:        number,
): Promise<"ok" | "duplicate_phone" | "duplicate_photo"> {
  const now = new Date();

  try {
    await prisma.memberAccount.create({
      data: {
        phone,
        passwordHash,
        status,
        prefPickLimit: active?.prefPickLimit,
        approvedAt:    status === "active" || status === "suspended" ? now : undefined,
        rejectReason:  status === "rejected" ? "더미 데이터: 얼굴이 잘 보이는 사진으로 다시 올려 주세요." : undefined,
        rejectedAt:    status === "rejected" ? now : undefined,
        profile:       { create: profileData(profile) },
        photos:        { create: photos },
        scoreEntries:  { create: { points: score, reason: "더미 데이터: 랜덤 점수" } }, // 합계(match_score)는 DB 트리거가 같이 더한다
        ...(active === null
          ? {}
          : {
              orders:    { create: { kind: "plan", planId: active.plan.id, profileCount: active.plan.profileCount, pickCount: active.pickCount, amount: active.amount, status: "confirmed", confirmedAt: now } },
              prefPicks: { create: active.picks.map((prefKey) => ({ prefKey })) },
            }),
      },
    });

    return "ok";
  } catch (error) {
    // 어느 값이 겹쳤는지 구분한다: 사진 위치(member_photos.file_key UNIQUE)인지 휴대폰 번호인지.
    if (isUniqueViolation(error)) {
      return /file_key/.test(`${JSON.stringify((error as { meta?: unknown }).meta ?? {})} ${(error as Error).message}`) ? "duplicate_photo" : "duplicate_phone";
    }

    throw error;
  }
}

/**
 * 승인 거절된 회원의 재등록: 프로필·선호 조건을 새로 등록하고, 기존 사진 기록을 모두 지우고 새 사진으로 바꾸며,
 * 심사 대기로 돌려 보낸다. 한 트랜잭션이다. 지운 사진의 파일 키를 돌려주면 호출한 쪽이 저장소에서 파일을 지운다.
 * 거절 상태가 아니면 "not_rejected".
 */
export async function reapplyWithRegistration(
  memberId: number,
  input:    ReapplyInput,
  photos:   PhotoToSave[],
  message:  string,
): Promise<{ oldFileKeys: string[] } | "not_rejected"> {
  return prisma.$transaction(async (tx) => {
    const moved = await tx.memberAccount.updateMany({
      where: { id: memberId, status: "rejected" },
      data:  { status: "pending", reapplyMessage: message, reappliedAt: new Date() },
    });
    if (moved.count === 0) {
      return "not_rejected" as const;
    }

    const old = await tx.memberPhoto.findMany({ where: { memberId }, select: { fileKey: true } });
    await tx.memberPhoto.deleteMany({ where: { memberId } });
    await tx.memberPhoto.createMany({ data: photos.map((photo) => ({ memberId, ...photo })) });
    // 프로필은 지우고 새로 만든다. 선호 조건에서 "제한 없음"으로 바꾼 항목은 컬럼을 빼서 DB 기본값이 들어가야 하는데,
    // update 는 값을 빼면 예전 값이 남기 때문이다. (기본값의 원본은 DB 한 곳)
    await tx.memberProfile.delete({ where: { memberId } });
    await tx.memberProfile.create({ data: { memberId, ...profileData(input) } });

    return { oldFileKeys: old.map((o) => o.fileKey) };
  });
}

export async function insertSession(memberId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await prisma.memberSession.create({ data: { memberId, tokenHash, expiresAt } });
}

export async function findMemberBySessionHash(tokenHash: string): Promise<SessionMember | null> {
  // 화면을 그리는 중에 호출된다. new Date() 는 매 요청마다 달라지는 값이라, 요청이 들어온 뒤에 계산하도록 먼저 연결을 기다린다(Cache Components).
  await connection();

  const session = await prisma.memberSession.findFirst({
    where:   {
      tokenHash,
      expiresAt: { gt: new Date() },
      member:    { status: { not: "suspended" }, profile: { isNot: null } },
    },
    include: {
      member: {
        include: {
          profile: true,
          photos:  { where: { kind: "face" }, orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
    },
  });
  const member = session?.member;

  return member?.profile
    ? {
        id:           Number(member.id),
        phone:        member.phone,
        name:         member.profile.name,
        gender:       member.profile.gender as Gender,
        status:       member.status as MemberStatus,
        facePhotoId:  member.photos[0] ? Number(member.photos[0].id) : null,
        rejectReason: member.rejectReason,
        reapplied:    member.reappliedAt !== null,
      }
    : null;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await prisma.memberSession.deleteMany({ where: { tokenHash } });
}

/** 본인 소유 사진만 조회한다. 소유자가 다르면 null. */
export async function findOwnPhoto(
  photoId:  number,
  memberId: number,
): Promise<{ fileKey: string; mime: string } | null> {
  return prisma.memberPhoto.findFirst({ where: { id: photoId, memberId }, select: { fileKey: true, mime: true } });
}

/** 다른 회원이 볼 수 있는 사진(얼굴·스타일)인지 확인하기 위한 조회. 신분증·직업 증명은 돌려주지 않는다. */
export async function findSharablePhoto(photoId: number): Promise<{ fileKey: string; mime: string; ownerId: number } | null> {
  const row = await prisma.memberPhoto.findFirst({
    where:  { id: photoId, kind: { in: ["face", "style"] } },
    select: { fileKey: true, mime: true, memberId: true },
  });

  return row ? { fileKey: row.fileKey, mime: row.mime, ownerId: Number(row.memberId) } : null;
}

export async function listPhotoIds(memberId: number): Promise<{ id: number; kind: PhotoKind }[]> {
  const rows = await prisma.memberPhoto.findMany({
    where:   { memberId },
    orderBy: [{ kind: "asc" }, { sortOrder: "asc" }],
    select:  { id: true, kind: true },
  });

  return rows.map((r) => ({ id: Number(r.id), kind: r.kind as PhotoKind }));
}

// ───────────────────────── 관리자용 ─────────────────────────

export interface AdminMemberSummary {
  id:            number;
  phone:         string;
  name:          string;
  gender:        Gender;
  birthYear:     number;
  region:        string;
  status:        MemberStatus;
  prefPickLimit: number;
  createdAt:     Date;
  lastLoginAt:   Date | null;
  lastActiveAt:  Date;
  photos:        { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서. 목록은 첫 사진만 미리 보여 주고 누르면 모두 보여 준다
  reapplied:     boolean; // 승인 거절 뒤 재승인을 요청한 심사 대기 회원
  rejoined:      boolean; // 탈퇴했다가 같은 휴대폰 번호로 다시 가입한 회원(저장하지 않고 member_withdrawals 의 번호로 판정, findRejoinedPhones)
}

/**
 * 재가입 판정의 원본. 탈퇴하면 계정 번호가 w+id 로 바뀌고 원래 번호는 member_withdrawals.phone 에만 남으므로,
 * 지금 계정의 번호가 거기에 있으면 재가입이다. 별도 컬럼에 저장하지 않는다(보관 기한이 지나 행이 지워지면 재가입 표시도 사라진다).
 */
async function findRejoinedPhones(phones: string[]): Promise<Set<string>> {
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
  status:     MemberStatus | null;
  gender:     Gender | null;
  region:     string | null;    // 시·도(REGION_OPTIONS)
  ageGroup:   MemberAgeGroup;
  reapplied:  boolean;          // 승인 거절 뒤 재승인을 요청한 회원만
  rejoined:   boolean;          // 탈퇴 뒤 같은 번호로 재가입한 회원만
  intro:      "all" | "needed"; // needed = 소개 필요(needsIntroduction: 승인 완료 · 남은 소개 수 있음 · 마지막 소개 후 간격이 지남)
  quota:      "all" | "has" | "none"; // 남은 소개 수가 있는 회원 / 없는 회원
  picked:     "all" | "yes" | "no"; // 중요 조건 선택을 마친 회원 / 고를 수 있는데 아직 마치지 않은 회원(판정은 getPrefPickState, 회원 화면과 같다)
  prefKey:    string | null;        // 이 항목(PREF_ITEMS 의 key)을 중요 선호 조건으로 고른 회원만
  ticketHold: boolean;              // 매칭권 미구매로 묶인 회원만(src/features/payment/domain/match-ticket.ts)
  atRisk:     boolean;              // 정지 예정(매칭권 미구매 또는 무응답 기한 진행 중)인 회원만(findAtRiskMemberIds)
  tickets:    "all" | "has" | "none"; // 보유 매칭권이 있는 / 없는 회원
  plan:       "all" | "none" | number; // 이 이용권(ticket_plans.id)을 받은 적 있는 회원 / 이용권을 받은 적 없는 회원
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
  needsIntro:  boolean;                // 매칭권 미구매로 묶였으면 false(소개할 수 없다)
  ticketHold:  MatchTicketHold | null; // 매칭권 미구매. 묶이지 않았으면 null
  suspension:  { at: Date; cause: SuspensionCause } | null; // 정지 예정(원인·시각). 없으면 null(getSuspensionDeadlines)
  matchTickets: number;                // 보유 매칭권
  planName:    string | null;          // 지금 쓰는 이용권 이름. 없으면 null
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

  if (query.status !== null) {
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
    and.push({ profile: { is: { birthYear: { gte: now.getFullYear() - to, lte: now.getFullYear() - from } } } });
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

  if (query.atRisk) {
    and.push({ id: { in: [...(await findAtRiskMemberIds())].map(BigInt) } });
  }

  if (query.tickets !== "all") {
    const ids = [...(await findMemberIdsWithMatchTickets())].map(BigInt);
    and.push(query.tickets === "has" ? { id: { in: ids } } : { id: { notIn: ids } });
  }

  if (query.plan !== "all") {
    const confirmedPlan = { kind: "plan", status: "confirmed" } as const;
    and.push(query.plan === "none" ? { orders: { none: confirmedPlan } } : { orders: { some: { ...confirmedPlan, planId: query.plan } } });
  }

  if (query.joinedDays !== null) {
    and.push({ createdAt: { gte: new Date(now.getTime() - query.joinedDays * 86_400_000) } });
  }

  if (query.login !== "all") {
    const since = query.login === "today" ? new Date(new Date(now).setHours(0, 0, 0, 0)) : new Date(now.getTime() - (query.login === "7" ? 7 : 30) * 86_400_000);
    and.push(query.login === "inactive" ? { OR: [{ lastLoginAt: null }, { lastLoginAt: { lt: since } }] } : { lastLoginAt: { gte: since } });
  }

  // 중요 조건 필터: 저장된 행을 그대로 세지 않고, 회원 화면과 같은 판정(getPrefPickState)으로 거른다.
  // "상관없음"으로 바꾼 조건은 고른 것으로 보지 않고, 개수가 모자라면 아직 고르지 않은 것으로 본다(선택을 마쳤는가 = done).
  if (query.picked !== "all" || query.prefKey !== null) {
    const { getPrefPickState } = await import("@/features/member/server/member-prefs"); // member-prefs 가 이 파일을 불러서, 순환을 피하려고 쓸 때 불러온다
    const pool                 = await prisma.memberAccount.findMany({ where: { AND: [...and, { status: MEMBER_STATUS.ACTIVE }] }, select: { id: true } });
    const states               = await Promise.all(pool.map(async (r) => ({ id: r.id, state: await getPrefPickState(Number(r.id)) })));
    const matched              = states.filter(({ state }) => {
      if (state === null || state.base === 0) {
        return false;
      }
      if (query.picked === "yes" && !state.done) {
        return false;
      }
      if (query.picked === "no" && (state.done || !state.paid || state.required === 0)) {
        return false; // 아직 고르지 않음 = 이용권 결제가 확인돼 고를 수 있는데 선택을 마치지 않음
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
    const all     = await prisma.memberAccount.findMany({ where, select: { id: true, status: true }, orderBy: MEMBER_ORDER[query.sort === "intro" ? "oldest" : query.sort] });
    const allStat = await computeQuotas(prisma, all.map((r) => Number(r.id)));
    const allHeld = query.intro === "needed" ? await findMatchTicketHolds(null) : new Map<number, MatchTicketHold>();
    const matched = all
      .map((r) => ({ id: Number(r.id), status: r.status, q: allStat.get(Number(r.id))! }))
      .filter((r) => (query.intro !== "needed" || (!allHeld.has(r.id) && needsIntroduction({ status: r.status, ...r.q }, now))) && (query.quota === "all" || (query.quota === "has") === (r.q.remaining > 0)));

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
  const [rejoinedPhones, holds, suspensions, balances, plans] = await Promise.all([
    findRejoinedPhones(rows.map((r) => r.phone)),
    findMatchTicketHolds(rowIds),
    getSuspensionDeadlines(rowIds),
    getMatchTicketBalances(rowIds),
    Promise.all(rowIds.map(async (id) => [id, (await getCurrentPlan(id))?.name ?? null] as const)).then((pairs) => new Map(pairs)),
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
          status:        row.status as MemberStatus,
          prefPickLimit: row.prefPickLimit,
          createdAt:     row.createdAt,
          lastLoginAt:   row.lastLoginAt,
          lastActiveAt:  row.lastActiveAt,
          photos:        row.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
          reapplied:     row.reappliedAt !== null,
          rejoined:      rejoinedPhones.has(row.phone),
          score:         row.matchScore,
          remaining:     stats.get(Number(row.id))?.remaining ?? 0,
          lastIntroAt:   stats.get(Number(row.id))?.lastIntroAt ?? null,
          needsIntro:    !holds.has(Number(row.id)) && needsIntroduction({ status: row.status, remaining: stats.get(Number(row.id))?.remaining ?? 0, lastIntroAt: stats.get(Number(row.id))?.lastIntroAt ?? null }, now),
          ticketHold:    holds.get(Number(row.id)) ?? null,
          suspension:    suspensions.get(Number(row.id)) ?? null,
          matchTickets:  balances.get(Number(row.id)) ?? 0,
          planName:      plans.get(Number(row.id)) ?? null,
        }]
      : [],
  );

  return { items, total, page, size: query.size };
}

export interface AdminMemberDetail extends AdminMemberSummary {
  rejectReason:   string;
  suspendReason:  string;      // 정지 사유. 빈 문자열=정지된 적 없음
  suspendedAt:    Date | null; // 정지한 시각
  reapplyMessage: string;
  reappliedAt:    Date | null;
  prefPicks:      string[]; // 회원이 고른 중요 선호 조건 키(src/features/member/domain/pref-items.ts)
  profile:        MemberProfile;
  // photos 는 상세에서는 신분증·직업 증명까지 모든 종류의 사진이다.
}

export async function findMemberForAdmin(id: number): Promise<AdminMemberDetail | null> {
  const row = await prisma.memberAccount.findUnique({
    where:   { id },
    include: { profile: true, prefPicks: true, photos: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } },
  });
  if (row === null || row.profile === null) {
    return null;
  }

  return {
    id:            Number(row.id),
    phone:         row.phone,
    name:          row.profile.name,
    gender:        row.profile.gender as Gender,
    birthYear:     row.profile.birthYear,
    region:        row.profile.region,
    status:        row.status as MemberStatus,
    prefPickLimit: row.prefPickLimit,
    createdAt:     row.createdAt,
    lastLoginAt:   row.lastLoginAt,
    lastActiveAt:  row.lastActiveAt,
    reapplied:     row.reappliedAt !== null,
    rejoined:      (await findRejoinedPhones([row.phone])).has(row.phone),
    rejectReason:   row.rejectReason,
    suspendReason:  row.suspendReason,
    suspendedAt:    row.suspendedAt,
    reapplyMessage: row.reapplyMessage,
    reappliedAt:   row.reappliedAt,
    prefPicks:     row.prefPicks.map((p) => p.prefKey),
    profile:       row.profile,
    photos:        row.photos.map((p) => ({ id: Number(p.id), kind: p.kind as PhotoKind })),
  };
}

/** 심사대기 회원을 승인(active)하고 선호 조건 최대 수를 정한다. 거절·재요청 기록은 지운다. 대상이 아니면 false. */
export async function approveMember(id: number, prefPickLimit: number): Promise<boolean> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id, status: "pending" },
    data:  { status: "active", prefPickLimit, approvedAt: new Date(), rejectReason: "", rejectedAt: null, reapplyMessage: "", reappliedAt: null },
  });

  return count > 0;
}

/** 심사대기 회원의 승인을 거절하고 사유를 저장한다(회원도 홈에서 본다). 재요청 기록은 비운다. 심사대기가 아니면 false. */
export async function rejectMember(id: number, reason: string): Promise<boolean> {
  const { count } = await prisma.memberAccount.updateMany({
    where: { id, status: "pending" },
    data:  { status: "rejected", rejectReason: reason, rejectedAt: new Date(), reapplyMessage: "", reappliedAt: null },
  });

  return count > 0;
}

/**
 * 목록 일괄 상태 변경 한 명분. 현재 상태가 BULK_STATUS_FROM 에 맞지 않으면 false 로 건너뛴다.
 * - active: 심사 대기는 승인(approveMember), 승인 거절·정지는 복구(거절·정지 기록을 지우고, 선호 조건 기본 개수가 아직 0 이면 limit 로 정한다).
 * - rejected: 심사 대기만(rejectMember). suspended: 승인 완료만(사유·시각 기록). pending: 승인 거절만 심사 대기로 되돌린다.
 * 돌려주는 값: "approved"(심사 대기를 승인함) | "changed"(그 밖의 변경) | false(건너뜀).
 */
export async function changeMemberStatus(id: number, target: MemberStatus, { limit, reason }: { limit: number; reason: string }): Promise<"approved" | "changed" | false> {
  if (target === "active") {
    if (await approveMember(id, limit)) {
      return "approved";
    }

    const { count } = await prisma.memberAccount.updateMany({
      where: { id, status: { in: ["rejected", "suspended"] } },
      data:  { status: "active", rejectReason: "", rejectedAt: null, reapplyMessage: "", reappliedAt: null, suspendReason: "", suspendedAt: null },
    });
    if (count === 0) {
      return false;
    }

    await prisma.memberAccount.updateMany({ where: { id, prefPickLimit: 0 }, data: { prefPickLimit: limit } });
    await prisma.memberAccount.updateMany({ where: { id, approvedAt: null }, data: { approvedAt: new Date() } });
    // 정지 중에 지급한 보유 매칭권은 승인 완료일 때만 쓰이므로(applyHeldTickets) 복구한 뒤 바로 써서, 미구매로 다시 정지되지 않게 한다.
    await applyHeldTickets(id);

    return "changed";
  }

  if (target === "rejected") {
    return (await rejectMember(id, reason)) ? "changed" : false;
  }

  const { count } = target === "suspended"
    ? { count: (await suspendMembers([id], reason)).length } // 정지는 소개 정리까지 함께 한다
    : await prisma.memberAccount.updateMany({ where: { id, status: "rejected" }, data: { status: "pending", rejectReason: "", rejectedAt: null } });

  return count > 0 ? "changed" : false;
}

/** 소개 상대에게 공개한 항목(member_profiles.public_fields). 프로필이 없으면 null. */
export async function findPublicFields(memberId: number): Promise<VisibilityKey[] | null> {
  const p = await prisma.memberProfile.findUnique({ where: { memberId }, select: { publicFields: true } });

  return p === null ? null : normalizeVisibility(p.publicFields);
}

/** 공개 항목을 바꾼다(내 정보 → 프로필 공개 설정). 값 자체(학력 등)는 바꾸지 않는다. */
export async function updatePublicFields(memberId: number, fields: VisibilityKey[]): Promise<boolean> {
  const { count } = await prisma.memberProfile.updateMany({ where: { memberId }, data: { publicFields: fields } });

  return count > 0;
}

/** 회원 본인의 프로필·선호 조건(다시 등록 화면에 미리 채울 값). BigInt·Date 를 뺀 폼 값만 돌려준다. 없으면 null. */
export async function findProfileForm(memberId: number): Promise<MemberProfileForm | null> {
  const p = await prisma.memberProfile.findUnique({ where: { memberId } });
  if (p === null) {
    return null;
  }

  const { memberId: _memberId, createdAt: _createdAt, updatedAt: _updatedAt, ...form } = p; // eslint-disable-line @typescript-eslint/no-unused-vars

  return form;
}

/** 관리자가 회원의 프로필·선호 조건을 고쳐 저장한다. 회원이 없거나 승인 거절 상태면 false. */
export async function updateMemberProfile(id: number, data: MemberEditInput): Promise<boolean> {
  const { count } = await prisma.memberProfile.updateMany({ where: { memberId: id, member: { status: { not: "rejected" } } }, data });

  return count > 0;
}

/** 관리자가 사진을 볼 때 쓴다. 소유자를 따지지 않는다. 호출 전에 관리자 확인이 필요하다. */
export async function findPhotoById(photoId: number): Promise<{ fileKey: string; mime: string } | null> {
  return prisma.memberPhoto.findUnique({ where: { id: photoId }, select: { fileKey: true, mime: true } });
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
 * 그래서 대시보드 숫자와 카드를 눌러 가는 목록(?intro=needed · ?hold=held · ?reapply=yes)의 건수가 늘 같다.
 */
export async function countMemberTodos(): Promise<{ introNeeded: number; ticketHold: number; reapplied: number }> {
  const base: MemberListQuery = {
    sort: "newest", q: "", status: null, gender: null, region: null, ageGroup: "all", reapplied: false, rejoined: false, intro: "all", quota: "all", picked: "all",
    prefKey: null, ticketHold: false, atRisk: false, tickets: "all", plan: "all", joinedDays: null, login: "all", page: 1, size: 1,
  };
  const [introNeeded, ticketHold, reapplied] = await Promise.all([
    listMembersForAdmin({ ...base, intro: "needed" }),
    listMembersForAdmin({ ...base, ticketHold: true }),
    listMembersForAdmin({ ...base, reapplied: true }),
  ]);

  return { introNeeded: introNeeded.total, ticketHold: ticketHold.total, reapplied: reapplied.total };
}

// ───────────────────────── 선호 선택·내 정보 수정 ─────────────────────────

/** 선호 선택 화면에 필요한 값: 운영진이 정한 개수, 선호 조건(프로필), 이미 고른 항목 키. 회원이 없으면 null. */
/** 회원이 무료로 고를 수 있는 선호 조건 기본 개수(승인할 때 운영진이 정한 값). 없거나 승인 전이면 0. */
export async function findPrefPickBase(memberId: number): Promise<number> {
  const row = await prisma.memberAccount.findUnique({ where: { id: memberId }, select: { prefPickLimit: true } });

  return row?.prefPickLimit ?? 0;
}

export async function findPickData(memberId: number): Promise<{ limit: number; profile: MemberProfileForm; picks: string[] } | null> {
  const account = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: { prefPicks: true } });
  const profile = await findProfileForm(memberId);

  return account && profile ? { limit: account.prefPickLimit, profile, picks: account.prefPicks.map((p) => p.prefKey) } : null;
}

/** 고른 중요 선호 조건을 통째로 바꾼다. */
export async function replacePrefPicks(memberId: number, keys: string[]): Promise<void> {
  await prisma.$transaction([
    prisma.memberPrefPick.deleteMany({ where: { memberId } }),
    prisma.memberPrefPick.createMany({ data: keys.map((prefKey) => ({ memberId, prefKey })) }),
  ]);
}

/** 선호 조건 컬럼 이름. "제한 없음"(null)은 값을 지우는 대신 DB 기본값으로 되돌릴 때 이 이름을 쓴다. */
const PREF_COLUMNS = {
  prefBirthYearMin: "pref_birth_year_min",
  prefBirthYearMax: "pref_birth_year_max",
  prefHeightMin:    "pref_height_min",
  prefHeightMax:    "pref_height_max",
  prefDrinkMax:     "pref_drink_max",
  prefEducationMin: "pref_education_min",
  prefEducationMax: "pref_education_max",
  prefAssetMin:     "pref_asset_min",
  prefAssetMax:     "pref_asset_max",
  prefIncomeMin:    "pref_income_min",
  prefIncomeMax:    "pref_income_max",
} as const;

/** 회원이 소개 세 문항(성격 및 연애관 · 매력포인트 · 만나고 싶은 분)만 고친다. 다른 프로필 값은 건드리지 않는다. */
export async function updateProfileTexts(memberId: number, texts: ProfileTexts): Promise<void> {
  await prisma.memberProfile.update({ where: { memberId }, data: { personality: texts.personality, charm: texts.charm, idealType: texts.idealType } });
}

/**
 * 회원이 내 정보에서 선호 조건을 고친다. "제한 없음"으로 바꾼 항목은 DB 기본값(DEFAULT)으로 되돌린다(기본값 원본은 DB 한 곳).
 * 이미 고른 중요 조건(member_pref_picks)은 항목 키만 저장하므로 선호 조건을 바꿔도 그대로 둔다.
 */
export async function updateMemberPreferences(memberId: number, prefs: ParsedPreferences): Promise<void> {
  const data: Prisma.MemberProfileUpdateInput = {};
  const reset: string[]                       = [];

  for (const [key, value] of Object.entries(prefs)) {
    if (value === null) {
      reset.push(PREF_COLUMNS[key as keyof typeof PREF_COLUMNS]);
    } else {
      (data as Record<string, unknown>)[key] = value;
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.memberProfile.update({ where: { memberId }, data });

    // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
    const table = `"${getSchema()}".member_profiles`;
    for (const column of reset) {
      // column 은 위 PREF_COLUMNS 의 고정 이름만 들어온다.
      await tx.$executeRawUnsafe(`UPDATE ${table} SET ${column} = DEFAULT WHERE member_id = $1`, BigInt(memberId));
    }
  });
}

/** 프로필 사진 한 종류의 새 구성. layout 은 최종 순서이고, 숫자는 그대로 두는 기존 사진 id, null 은 새로 올린 사진(added 에 올린 순서대로)이다. */
export interface PhotoPlan {
  kind:   PhotoKind;
  layout: (number | null)[];
  added:  PhotoToSave[];
}

/**
 * 프로필 사진을 바뀐 것만 반영한다. 빠진 사진은 지우고, 새 사진은 추가하고, 남은 사진은 순서가 달라진 것만 sort_order 를 바꾼다.
 * (member_id, kind, sort_order) 가 유일해서, 순서가 바뀌는 사진은 먼저 음수로 비켜 둔 뒤 새 사진을 넣고 최종 순서로 옮긴다.
 * 지운 사진의 파일 키를 돌려주면 호출한 쪽이 저장소에서 파일을 지운다. 내 사진이 아닌 id 가 섞여 있으면 "invalid".
 */
export async function applyPhotoPlans(memberId: number, plans: PhotoPlan[]): Promise<string[] | "invalid"> {
  return prisma.$transaction(async (tx) => {
    const removedKeys: string[] = [];

    for (const plan of plans) {
      const existing = await tx.memberPhoto.findMany({ where: { memberId, kind: plan.kind } });
      const kept     = plan.layout.filter((id): id is number => id !== null);
      const valid    = new Set(kept).size === kept.length
        && kept.every((id) => existing.some((e) => Number(e.id) === id))
        && plan.layout.length - kept.length === plan.added.length;
      if (!valid) {
        return "invalid" as const;
      }

      const removed = existing.filter((e) => !kept.includes(Number(e.id)));
      await tx.memberPhoto.deleteMany({ where: { id: { in: removed.map((e) => e.id) } } });
      removedKeys.push(...removed.map((e) => e.fileKey));

      // 순서가 달라진 기존 사진만 옮긴다.
      const moves = plan.layout.flatMap((id, index) => {
        const row = id === null ? undefined : existing.find((e) => Number(e.id) === id);

        return row && row.sortOrder !== index + 1 ? [{ id: row.id, sortOrder: index + 1 }] : [];
      });
      for (const move of moves) {
        await tx.memberPhoto.update({ where: { id: move.id }, data: { sortOrder: -move.sortOrder } });
      }

      let next = 0;
      for (const [index, id] of plan.layout.entries()) {
        if (id === null) {
          await tx.memberPhoto.create({ data: { memberId, ...plan.added[next++], sortOrder: index + 1 } });
        }
      }

      for (const move of moves) {
        await tx.memberPhoto.update({ where: { id: move.id }, data: { sortOrder: move.sortOrder } });
      }
    }

    return removedKeys;
  });
}

export async function findPasswordHash(memberId: number): Promise<string | null> {
  const row = await prisma.memberAccount.findUnique({ where: { id: memberId }, select: { passwordHash: true } });

  return row?.passwordHash ?? null;
}

export async function updatePasswordHash(memberId: number, passwordHash: string): Promise<void> {
  await prisma.memberAccount.update({ where: { id: memberId }, data: { passwordHash } });
}

export type WithdrawResult = { fileKeys: string[] };

/**
 * 회원 탈퇴. 지울 수 있는 것은 모두 지우고, 다른 회원 화면에 보이는 기록만 남겨 "탈퇴 회원"으로 보이게 한다. 한 트랜잭션이다.
 * - 분리 보관: 결제·분쟁 확인에 필요한 이름·휴대폰 번호를 member_withdrawals 로 옮긴다(원본은 아래에서 지우거나 바꾼다). 기한이 지나면 purgeExpiredWithdrawals 가 지운다.
 * - 지움: 프로필, 사진 기록(파일 키를 돌려주면 호출한 쪽이 파일을 지운다), 세션, 약관 동의, 고른 조건,
 *         내가 받은 소개 중 상대에게 보이지 않는 것(아직 답하지 않음·패스).
 * - 남김(결제 기록, 전자상거래법 5년): 내 주문·환불·지급. 계정 행(status=withdrawn)에 연결된 채 남고 화면에는 "탈퇴 회원"으로 보인다.
 *   정지 회원의 주문과 같은 상태라 매칭권 계산(findReturnedMatchTickets 등)은 정지·탈퇴를 같은 규칙으로 본다.
 * - 돌려줌: 나를 소개받은 분의 끝나지 않은 소개(답 대기, 서로 매칭 희망이 아닌 매칭 희망)를 반환 표시해 그분의 소개 수를 1씩 돌려준다(목록에서 사라지고 주문 내역에 기록).
 * - 남김(상대에게 보임): 상대가 받은 소개(나를 소개받음), 내가 OK 해서 상대의 "나를 선택한 분"에 있는 소개, 상대의 매칭권 주문.
 *   상대의 결제 완료 매칭권 주문은 그대로 두고, 상대가 사지 않은 채 끝났으면 계산으로 자동 반환된다(findReturnedMatchTickets). 탈퇴한 회원과는 이어질 수 없다.
 * - 계정 행: status=withdrawn, 휴대폰 번호는 w+id(같은 번호로 다시 가입 가능), 비밀번호 해시는 비운다(로그인 불가).
 */
export async function withdrawMember(memberId: number): Promise<WithdrawResult> {
  return prisma.$transaction(async (tx) => {
    const [photos, account] = await Promise.all([
      tx.memberPhoto.findMany({ where: { memberId }, select: { fileKey: true } }),
      tx.memberAccount.findUniqueOrThrow({ where: { id: memberId }, select: { phone: true, profile: { select: { name: true } } } }),
    ]);
    const now = new Date();

    await tx.memberWithdrawal.create({ data: { memberId, name: account.profile?.name ?? "", phone: account.phone } });

    // 나와 끝나지 않은 다른 회원의 소개를 반환해 그분들의 소개 수를 돌려준다(정지와 같은 규칙, docs/product/suspend-withdraw.md).
    await closeIntroductionsWith(tx, memberId, "withdrawn", now);

    await tx.matchIntroduction.deleteMany({ where: { memberId, response: { not: "ok" }, orders: { none: {} } } }); // 주문이 걸린 소개는 결제 기록이라 남긴다
    await tx.memberPhoto.deleteMany({ where: { memberId } });
    await tx.memberSession.deleteMany({ where: { memberId } });
    await tx.memberPushSubscription.deleteMany({ where: { memberId } }); // 탈퇴하면 모든 기기의 알림을 끊는다
    await tx.memberConsent.deleteMany({ where: { memberId } });
    await tx.memberPrefPick.deleteMany({ where: { memberId } });
    await tx.memberProfile.deleteMany({ where: { memberId } });
    await tx.memberAccount.update({
      where: { id: memberId },
      data:  {
        status:           "withdrawn",
        withdrawnAt:      now,
        phone:            `w${memberId}`,
        passwordHash:     "",
        failedLoginCount: 0,
        lockedUntil:      null,
        rejectReason:     "",
        reapplyMessage:   "",
      },
    });

    return { fileKeys: photos.map((p) => p.fileKey) };
  });
}

/** 분리 보관 중인 탈퇴 회원 한 명(최고관리자 화면). 주문 합계는 payment_orders 에서 계산한다. */
export interface WithdrawalRow {
  memberId:      number;
  name:          string;
  phone:         string;
  withdrawnAt:   Date;
  keepUntil:     Date;
  paidCount:     number; // 결제 완료 주문 수
  paidAmount:    number; // 결제 완료 주문 금액 합계
  refundedCount: number; // 환불 완료 주문 수
}

export type WithdrawalSort = "newest" | "oldest";

/** 분리 보관 중인 탈퇴 회원 목록. 검색은 이름 또는 휴대폰 번호(숫자만, 부분 일치). */
export async function listWithdrawalsForAdmin(query: { searchType: "name" | "phone"; q: string; sort: WithdrawalSort; page: number; size: number }): Promise<Paged<WithdrawalRow>> {
  const phone = query.q.replace(/\D/g, "");
  const where: Prisma.MemberWithdrawalWhereInput = query.q === "" ? {} : query.searchType === "name" ? { name: { contains: query.q } } : { phone: { contains: phone === "" ? query.q : phone } };
  const total = await prisma.memberWithdrawal.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.memberWithdrawal.findMany({
    where,
    include: { member: { select: { withdrawnAt: true, orders: { select: { status: true, amount: true } } } } },
    orderBy: [{ member: { withdrawnAt: query.sort === "oldest" ? "asc" : "desc" } }, { memberId: query.sort === "oldest" ? "asc" : "desc" }],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return {
    items: rows.map((r) => {
      const at   = r.member.withdrawnAt ?? new Date(0); // 이 테이블의 행은 탈퇴 때만 생기므로 withdrawnAt 이 항상 있다
      const paid = r.member.orders.filter((o) => o.status === "confirmed");

      return {
        memberId:      Number(r.memberId),
        name:          r.name,
        phone:         r.phone,
        withdrawnAt:   at,
        keepUntil:     withdrawalKeepUntil(at),
        paidCount:     paid.length,
        paidAmount:    paid.reduce((sum, o) => sum + o.amount, 0),
        refundedCount: r.member.orders.length - paid.length,
      };
    }),
    total,
    page,
    size: query.size,
  };
}

/** 보관 기한(WITHDRAWAL_KEEP_YEARS)이 지난 탈퇴 회원의 이름·연락처를 지운다. 주문은 이름·연락처 없이 남는다(화면에는 "탈퇴 회원"). 지운 수를 돌려준다. */
export async function purgeExpiredWithdrawals(now: Date = new Date()): Promise<number> {
  const before = new Date(now);
  before.setFullYear(before.getFullYear() - WITHDRAWAL_KEEP_YEARS);
  const { count } = await prisma.memberWithdrawal.deleteMany({ where: { member: { withdrawnAt: { lt: before } } } });

  return count;
}
