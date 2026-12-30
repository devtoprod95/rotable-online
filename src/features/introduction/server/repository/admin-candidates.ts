import "server-only";
import { MEMBER_STATUS, PHOTO_KIND, WITHDRAWN_NAME, type Gender, type PhotoKind } from "@/features/member/domain/member-options";
import { isAutoPass, makeCandidateComparer, rankCandidate, recommendCount } from "@/features/introduction/domain/introduction-rules";
import type { RecommendSettings } from "@/features/introduction/domain/recommend-settings";
import { getRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { PREF_ITEMS, activePrefItems, type ActivePrefItem } from "@/features/member/domain/pref-items";
import { INTRO_RESPONSE, type IntroResponse, type IntroReturn } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";
import { computeQuota } from "@/features/payment/server/repository";
import { findMatchTicketHolds } from "./deadlines";

/** 관리자 소개하기: 후보 목록과 소개 만들기. */

// ───────────── 관리자 ─────────────

export interface AdminIntroduction {
  id:        number;
  targetId:  number;
  name:      string;
  birthYear: number;
  region:    string;
  response:  IntroResponse;
  autoPass:  boolean;
  returned:  IntroReturn | null; // 소개 수를 돌려준 사유. NULL = 반환 안 됨
  createdAt: Date;
}

export interface IntroCandidate {
  id:             number;
  name:           string;
  birthYear:      number;
  height:         number;
  region:         string;
  job:            string;
  regionDetail:   string;
  mbti:           string;
  isSmoker:       boolean;
  drink:          string;
  religion:       string;
  education:      number;   // 학력 level (표시 이름은 EDUCATION_OPTIONS)
  hobbies:        string[];
  personality:    string;   // 소개 문항(PROFILE_TEXT_FIELDS)
  charm:          string;
  idealType:      string;
  photos:         { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서
  score:          number;   // 회원 점수 합계(member_accounts.match_score). 소개 상대에게는 공개하지 않는다.
  okCount:        number;   // 받은 OK 수: 이 사람이 소개받아 OK 를 받은 횟수(match_introductions 에서 센다. 따로 저장하지 않는다)
  unmet:          string[]; // 받는 회원이 고른 선호 조건 중 이 사람이 충족하지 못한 항목 이름. 비어 있으면 모두 충족
  reverseUnmet:   string[]; // 이 사람이 고른 선호 조건 중 받는 회원이 충족하지 못한 항목 이름. 비어 있으면 서로 조건이 맞음
  recentlyActive: boolean;  // 최근 RECENT_ACTIVE_DAYS 안에 활동함
}

/** 다른 후보 한 쪽의 크기. */
export const INTRO_PAGE_SIZE = 15;

export interface IntroCandidateList {
  seekerPicks: ActivePrefItem[]; // 받는 회원이 고른 선호 조건과 그 값(소개 화면에 보여 준다)
  recommended: IntroCandidate[]; // 시스템 추천: 선호 조건을 모두 충족한 후보를 인기순으로 recommendCount(최대 MAX_INTRODUCE)명
  candidates:  IntroCandidate[]; // 다른 후보: 요청한 쪽(page)의 INTRO_PAGE_SIZE명. 추천된 분도 순위대로 포함한다
  total:       number;           // 다른 후보 전체 수(onlyMatched 필터 적용 후)
  page:        number;           // 1부터. 범위를 벗어난 요청은 가까운 쪽으로 맞춘다
  pageSize:    number;
}

/** 회원에게 소개한 목록(최근순). */
export async function listIntroductionsForAdmin(memberId: number): Promise<AdminIntroduction[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId },
    include: {
      target: { select: {
        profile:       { select: { name: true, birthYear: true, region: true } },
        introductions: { where: { targetId: memberId }, select: { response: true, returnedReason: true } },
      } },
    },
    orderBy: { id: "desc" },
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    targetId:  Number(r.targetId),
    name:      r.target.profile?.name ?? WITHDRAWN_NAME, // 프로필이 없는 것은 탈퇴한 회원뿐이다
    birthYear: r.target.profile?.birthYear ?? 0,
    region:    r.target.profile?.region ?? "",
    response:  r.response as IntroResponse,
    autoPass:  isAutoPass(r, r.target.introductions[0]),
    returned:  r.returnedAt === null ? null : (r.returnedReason as IntroReturn),
    createdAt: r.createdAt,
  }));
}

/**
 * 소개할 수 있는 후보: 승인된 이성 회원 중 서로 소개 기록이 없는 분. 소개권은 보지 않는다(소개받는 쪽은 소개권 없이도 답하고 매칭권을 살 수 있다).
 * 한 번 소개한 분, 그리고 반대로 이 회원을 이미 소개받은 분(이미 답했거나 "나를 선택한 분"으로 보이는 분)은 다시 나오지 않는다.
 * 정렬: 매칭 가능성이 높은 순(makeCandidateComparer, introduction-rules.ts). 회원의 선호 조건 충족(고정) 다음은 관리자 추천 설정(match_settings)의 기준 순서.
 * 추천은 선호 조건을 모두 충족한 분만 대상이고, 회원이 선호 조건을 아직 고르지 않았으면 추천하지 않는다.
 * 운영진은 조건을 못 맞춘 분도 직접 고를 수 있지만 unmet 으로 이유를 보여 준다. q(이름 또는 휴대폰 번호 숫자)로 직접 찾을 수 있고, 검색할 때는 조건 충족 필터를 쓰지 않는다.
 *
 * 순위는 가벼운 조회(조건 판정에 필요한 컬럼만, 사진·긴 글 제외)로 전체를 매기고, 사진·소개글은 추천과 요청한 쪽의 분만 불러온다.
 * 조건 판정 규칙은 src/features/introduction/domain/introduction-rules.ts 한 곳이라 SQL 로 옮겨 적지 않고 서버 메모리에서 계산한다.
 */
export async function listIntroCandidates(
  memberId: number,
  gender: Gender,
  remaining: number,
  { page = 1, onlyMatched = true, q = "", settings: given }: { page?: number; onlyMatched?: boolean; q?: string; settings?: RecommendSettings } = {}, // settings: 요청 밖(자동 소개)에서 캐시 없이 읽은 추천 설정
): Promise<IntroCandidateList> {
  const seeker = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: { profile: true, prefPicks: true } });
  if (seeker?.profile == null) {
    return { seekerPicks: [], recommended: [], candidates: [], total: 0, page: 1, pageSize: INTRO_PAGE_SIZE };
  }

  const prefs       = seeker.profile;
  const picks       = seeker.prefPicks.map((p) => p.prefKey);
  const seekerPicks = activePrefItems(prefs, new Date().getFullYear()).filter((item) => picks.includes(item.key));

  const [pool, oks] = await Promise.all([prisma.memberAccount.findMany({
    where:  {
      id:           { not: memberId },
      status:       MEMBER_STATUS.ACTIVE,
      prefPicksSavedAt: { not: null }, // 선호 조건을 아직 저장하지 않은 회원은 매칭 탭을 쓸 수 없어 후보에서 뺀다
      profile:      { is: { gender: gender === "M" ? "F" : "M", ...(q !== "" && !/^\d+$/.test(q) ? { name: { contains: q } } : {}) } },
      introducedTo:  { none: { memberId } },           // 이 회원에게 이미 소개한 분
      introductions: { none: { targetId: memberId } }, // 반대로 이 회원을 이미 소개받은 분(중복 노출·이미 패스한 분 제외)
      ...(q !== "" && /^\d+$/.test(q) ? { phone: { contains: q } } : {}), // 운영진 검색: 숫자면 휴대폰 번호, 아니면 이름
    },
    select: {
      id:           true,
      matchScore:   true,
      lastActiveAt: true,
      prefPicks:    { select: { prefKey: true } },
      profile:      { select: {
        birthYear: true, height: true, region: true, isSmoker: true, drinkFrequency: true, religion: true, educationLevel: true, assetLevel: true, incomeLevel: true, hasCar: true, ownsHome: true,
        prefBirthYearMin: true, prefBirthYearMax: true, prefHeightMin: true, prefHeightMax: true, prefRegions: true, prefSmoker: true, prefDrinkMax: true, prefReligions: true,
        prefEducationMin: true, prefEducationMax: true, prefAssetMin: true, prefAssetMax: true, prefIncomeMin: true, prefIncomeMax: true, prefCarRequired: true, prefHomeRequired: true,
      } },
    },
  }), prisma.matchIntroduction.groupBy({ by: ["targetId"], where: { response: INTRO_RESPONSE.OK }, _count: { _all: true } })]);

  // 매칭권 미구매로 묶인 회원은 후보에서 뺀다(src/features/payment/domain/match-ticket.ts).
  const held       = await findMatchTicketHolds(pool.map((r) => Number(r.id)));
  const okByTarget = new Map(oks.map((o) => [Number(o.targetId), o._count._all]));

  const now      = new Date();
  const me       = { picks, prefs, traits: prefs };
  const settings = given ?? (await getRecommendSettings());
  const ranked = pool
    .flatMap((r) => r.profile === null || held.has(Number(r.id)) ? [] : [rankCandidate(me, {
      id:           Number(r.id),
      picks:        r.prefPicks.map((p) => p.prefKey),
      prefs:        r.profile,
      traits:       r.profile,
      lastActiveAt: r.lastActiveAt,
      score:        r.matchScore,
      okCount:      okByTarget.get(Number(r.id)) ?? 0,
    }, now, settings.recentActiveDays)])
    .sort(makeCandidateComparer(settings.sortKeys));

  const recommendedIds = ranked.filter((c) => c.unmet.length === 0).slice(0, recommendCount(remaining)).map((c) => c.id);
  const filtered       = onlyMatched && q === "" ? ranked.filter((c) => c.unmet.length === 0) : ranked; // 검색할 때는 조건 충족과 관계없이 찾은 분을 모두 보여 준다
  const pageCount      = Math.max(1, Math.ceil(filtered.length / INTRO_PAGE_SIZE));
  const safePage       = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const pageRows       = filtered.slice((safePage - 1) * INTRO_PAGE_SIZE, safePage * INTRO_PAGE_SIZE);

  const ids  = [...new Set([...recommendedIds, ...pageRows.map((c) => c.id)])];
  const full = await prisma.memberAccount.findMany({
    where:   { id: { in: ids } },
    include: { profile: true, photos: { where: { kind: { in: [PHOTO_KIND.FACE, PHOTO_KIND.STYLE] } }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } },
  });
  const rankOf    = new Map(ranked.map((c) => [c.id, c]));
  const prefLabel = (key: string): string => PREF_ITEMS.find((item) => item.key === key)?.label ?? key;
  const byId   = new Map(full.map((r) => [Number(r.id), r]));

  const toCandidate = (id: number): IntroCandidate[] => {
    const r    = byId.get(id);
    const rank = rankOf.get(id);
    if (r?.profile == null || rank === undefined) {
      return [];
    }

    return [{
      id,
      name:           r.profile.name,
      birthYear:      r.profile.birthYear,
      height:         r.profile.height,
      region:         r.profile.region,
      job:            r.profile.job,
      regionDetail:   r.profile.regionDetail,
      mbti:           r.profile.mbti,
      isSmoker:       r.profile.isSmoker,
      drink:          r.profile.drinkFrequency,
      religion:       r.profile.religion,
      education:      r.profile.educationLevel,
      hobbies:        r.profile.hobbies,
      personality:    r.profile.personality,
      charm:          r.profile.charm,
      idealType:      r.profile.idealType,
      photos:         r.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
      score:          rank.score,
      okCount:        rank.okCount,
      unmet:          rank.unmet.map(prefLabel),
      reverseUnmet:   rank.reverseUnmet.map(prefLabel),
      recentlyActive: rank.recentlyActive,
    }];
  };

  return {
    seekerPicks,
    recommended: recommendedIds.flatMap(toCandidate),
    candidates:  pageRows.flatMap((c) => toCandidate(c.id)),
    total:       filtered.length,
    page:        safePage,
    pageSize:    INTRO_PAGE_SIZE,
  };
}

export type CreateIntroResult = "ok" | "no_quota" | "invalid" | "duplicate" | "ticket_hold";

/**
 * 운영진이(adminId NULL 이면 자동 소개 예약 작업이) 회원에게 상대 여러 명을 한 번에 소개한다. 소개권의 남은 소개 수가 상대 수 이상이어야 하고,
 * 둘 다 승인된 이성 회원이어야 하며, 같은 상대를 두 번 소개하지 않는다. 하나라도 어긋나면 아무도 소개하지 않는다.
 * 소개 수 확인과 생성을 한 트랜잭션에서 한다.
 */
export async function createIntroductions(memberId: number, targetIds: number[], adminId: number | null): Promise<CreateIntroResult> {
  const ids = [...new Set(targetIds)];
  if (ids.length === 0) {
    return "invalid";
  }

  return prisma.$transaction(async (tx) => {
    // 서로 반대 방향으로 동시에 소개해도 먼저 저장된 이력을 확인하도록 같은 순서로 잠근다.
    const schema = Prisma.raw(`"${getSchema()}"`);
    await tx.$queryRaw`SELECT id FROM ${schema}.member_accounts WHERE id = ANY(${[memberId, ...ids]}::bigint[]) ORDER BY id FOR UPDATE`;
    const [member, targets] = await Promise.all([
      tx.memberAccount.findUnique({ where: { id: memberId }, include: { profile: true } }),
      tx.memberAccount.findMany({ where: { id: { in: ids } }, include: { profile: true } }),
    ]);
    const valid = !ids.includes(memberId)
      && member?.status === MEMBER_STATUS.ACTIVE && member.profile !== null
      && targets.length === ids.length
      && targets.every((t) => t.status === MEMBER_STATUS.ACTIVE && t.profile !== null && t.profile.gender !== member.profile!.gender);
    if (!valid) {
      return "invalid" as const;
    }

    if ((await tx.matchIntroduction.count({ where: { OR: [{ memberId, targetId: { in: ids } }, { targetId: memberId, memberId: { in: ids } }] } })) > 0) {
      return "duplicate" as const;
    }

    // 매칭권 미구매로 묶인 회원은 소개받지도, 소개되지도 않는다(src/features/payment/domain/match-ticket.ts).
    if ((await findMatchTicketHolds([memberId, ...ids])).size > 0) {
      return "ticket_hold" as const;
    }

    if ((await computeQuota(tx, memberId)).remaining < ids.length) {
      return "no_quota" as const;
    }

    await tx.matchIntroduction.createMany({ data: ids.map((targetId) => ({ memberId, targetId, adminId })) });

    return "ok" as const;
  });
}
