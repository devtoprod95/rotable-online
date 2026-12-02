import "server-only";
import { MEMBER_STATUS, PHOTO_KIND, WITHDRAWN_NAME, type Gender, type PhotoKind } from "@/domain/member-options";
import { recommendCount, unmetPicks } from "@/domain/introduction-rules";
import { PREF_ITEMS, activePrefItems, type ActivePrefItem } from "@/domain/pref-items";
import { INTRO_RESPONSE, ORDER_KIND, ORDER_STATUS, type IntroResponse, type OrderStatus } from "@/domain/payment";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/prisma";
import { computeQuota } from "@/server/repositories/payment";

/**
 * 소개 저장소(Prisma). 테이블명(match_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 소개 1행 = member 에게 target 을 소개한 것. 서로 OK 는 저장하지 않고 양쪽 행의 response 가 모두 ok 인가로 판정한다.
 * 회원에게 내보내는 프로필에는 연락처(휴대폰)와 신분증·직업 증명 사진을 넣지 않는다.
 */

/** 소개받은 상대의 공개 프로필. */
export interface IntroProfile {
  memberId:       number;
  name:           string;
  gender:         Gender;
  birthYear:      number;
  height:         number;
  job:            string;
  region:         string;
  regionDetail:   string;
  mbti:           string;
  isSmoker:       boolean;
  drinkFrequency: string;
  religion:       string;
  hobbies:        string[];
  educationLevel: number;
  intro:          string;
  idealType:      string;
  photoIds:       number[]; // 얼굴 사진 → 스타일 사진 순서
}

/** 새로 도착한 소개. 상대가 탈퇴했으면 profile 은 null(화면에 "탈퇴 회원"으로 보이고, 패스로만 정리할 수 있다). */
export interface NewIntroduction {
  id:      number;
  profile: IntroProfile | null;
  isNew:   boolean; // 아직 매칭 탭에서 확인하지 않음(홈에 N 표시)
}

/**
 * 나를 선택한 분. profile 은 매칭권을 구매해 결제가 확인된 뒤에만 채운다(그 전에는 나이대·지역만 알려 준다).
 * 상대가 탈퇴했으면 withdrawn 이 true 이고 나이·지역·프로필은 없다(화면에 "탈퇴 회원"). 매칭권도 살 수 없다.
 */
export interface ChosenMe {
  id:          number;                // 상대가 나를 OK 한 소개 행(매칭권 주문의 introduction_id)
  isNew:       boolean;               // 아직 매칭 탭에서 확인하지 않음(홈에 N 표시)
  withdrawn:   boolean;
  birthYear:   number;                // 탈퇴했으면 0
  region:      string;                // 탈퇴했으면 빈 문자열
  mutual:      boolean;               // 나도 상대에게 OK 했는가(서로 OK)
  orderId:     number | null;         // 취소되지 않은 매칭권 주문
  orderStatus: OrderStatus | null;
  profile:     IntroProfile | null;
}

const PROFILE_INCLUDE = {
  profile: true,
  photos:  { where: { kind: { in: [PHOTO_KIND.FACE, PHOTO_KIND.STYLE] } }, orderBy: [{ kind: "asc" as const }, { sortOrder: "asc" as const }] },
} satisfies Prisma.MemberAccountInclude;

type AccountWithProfile = Prisma.MemberAccountGetPayload<{ include: typeof PROFILE_INCLUDE }>;

function toIntroProfile(account: AccountWithProfile): IntroProfile | null {
  const p = account.profile;
  if (p === null) {
    return null;
  }

  return {
    memberId:       Number(account.id),
    name:           p.name,
    gender:         p.gender as Gender,
    birthYear:      p.birthYear,
    height:         p.height,
    job:            p.job,
    region:         p.region,
    regionDetail:   p.regionDetail,
    mbti:           p.mbti,
    isSmoker:       p.isSmoker,
    drinkFrequency: p.drinkFrequency,
    religion:       p.religion,
    hobbies:        p.hobbies,
    educationLevel: p.educationLevel,
    intro:          p.intro,
    idealType:      p.idealType,
    photoIds:       account.photos.map((ph) => Number(ph.id)),
  };
}

/** 새로 도착한 소개: 내가 아직 답하지 않은 소개. 최근에 받은 순. */
export async function listNewIntroductions(memberId: number): Promise<NewIntroduction[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId, response: INTRO_RESPONSE.NONE },
    include: { target: { include: PROFILE_INCLUDE } },
    orderBy: { id: "desc" },
  });

  return rows.flatMap((row) => {
    const profile = toIntroProfile(row.target);

    // 프로필이 없는 것은 탈퇴한 회원뿐이다(가입은 프로필과 함께 만들어진다).
    return profile || row.target.status === MEMBER_STATUS.WITHDRAWN ? [{ id: Number(row.id), profile, isNew: row.seenAt === null }] : [];
  });
}

/**
 * 나를 선택한 분: 나를 OK 한 소개 행들. 내가 매칭권을 사서 결제가 확인된 분만 프로필 전체를 돌려주고,
 * 그 전에는 나이(출생연도)·지역만 돌려준다.
 */
export async function listChosenMe(memberId: number): Promise<ChosenMe[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { targetId: memberId, response: INTRO_RESPONSE.OK },
    include: {
      member: { include: PROFILE_INCLUDE },
      orders: { where: { memberId, kind: ORDER_KIND.MATCH, status: { not: ORDER_STATUS.CANCELLED } }, orderBy: { id: "desc" }, take: 1 },
    },
    orderBy: { id: "desc" },
  });

  const mine = await prisma.matchIntroduction.findMany({
    where:  { memberId, response: INTRO_RESPONSE.OK, targetId: { in: rows.map((r) => r.memberId) } },
    select: { targetId: true },
  });
  const mutualIds = new Set(mine.map((m) => Number(m.targetId)));

  return rows.flatMap((row) => {
    const profile   = toIntroProfile(row.member);
    const withdrawn = row.member.status === MEMBER_STATUS.WITHDRAWN;
    if (profile === null && !withdrawn) {
      return [];
    }

    const order = row.orders[0];

    return [{
      id:          Number(row.id),
      isNew:       row.chosenSeenAt === null,
      withdrawn,
      birthYear:   profile?.birthYear ?? 0,
      region:      profile?.region ?? "",
      mutual:      mutualIds.has(Number(row.memberId)),
      orderId:     order ? Number(order.id) : null,
      orderStatus: order ? (order.status as OrderStatus) : null,
      profile:     order?.status === ORDER_STATUS.CONFIRMED ? profile : null, // 탈퇴했으면 null
    }];
  });
}

/** 매칭 탭을 열었을 때 새 소개·나를 선택한 분을 "확인함"으로 바꾼다. 홈의 N 표시가 이 값으로 정해진다. */
export async function markMatchesSeen(memberId: number): Promise<void> {
  const now = new Date();

  await prisma.$transaction([
    prisma.matchIntroduction.updateMany({ where: { memberId, seenAt: null }, data: { seenAt: now } }),
    prisma.matchIntroduction.updateMany({ where: { targetId: memberId, response: INTRO_RESPONSE.OK, chosenSeenAt: null }, data: { chosenSeenAt: now } }),
  ]);
}

/** 새로 도착한 소개에 OK 또는 패스로 답한다. 아직 답하지 않은 내 소개일 때만 바뀐다. 탈퇴한 회원에게는 OK 를 보낼 수 없다(패스로 정리만 한다). */
export async function respondToIntroduction(id: number, memberId: number, response: IntroResponse): Promise<boolean> {
  const { count } = await prisma.matchIntroduction.updateMany({
    where: {
      id,
      memberId,
      response: INTRO_RESPONSE.NONE,
      ...(response === INTRO_RESPONSE.OK ? { target: { status: { not: MEMBER_STATUS.WITHDRAWN } } } : {}),
    },
    data:  { response, respondedAt: new Date() },
  });

  return count > 0;
}

/** 회원이 소개 대상(owner)의 사진을 볼 수 있는가: 내가 소개받은 상대이거나, 나를 선택한 분을 매칭권으로 결제 확인받은 경우. */
export async function canViewMemberPhotos(viewerId: number, ownerId: number): Promise<boolean> {
  const intro = await prisma.matchIntroduction.findFirst({
    where: {
      OR: [
        { memberId: viewerId, targetId: ownerId },
        {
          memberId: ownerId,
          targetId: viewerId,
          response: INTRO_RESPONSE.OK,
          orders:   { some: { memberId: viewerId, kind: ORDER_KIND.MATCH, status: ORDER_STATUS.CONFIRMED } },
        },
      ],
    },
    select: { id: true },
  });

  return intro !== null;
}

// ───────────── 관리자 ─────────────

export interface AdminIntroduction {
  id:        number;
  targetId:  number;
  name:      string;
  birthYear: number;
  region:    string;
  response:  IntroResponse;
  createdAt: Date;
}

export interface IntroCandidate {
  id:           number;
  name:         string;
  birthYear:    number;
  height:       number;
  region:       string;
  job:          string;
  photos:       { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서
  okCount:      number;   // 인기 점수: 이 사람이 소개받아 OK 를 받은 횟수(match_introductions 에서 센다. 따로 저장하지 않는다)
  unmet:        string[]; // 받는 회원이 고른 중요 조건 중 이 사람이 충족하지 못한 항목 이름. 비어 있으면 모두 충족
}

export interface IntroCandidateList {
  seekerPicks:    ActivePrefItem[]; // 받는 회원이 고른 중요 조건과 그 값(소개 화면에 보여 준다)
  candidates:     IntroCandidate[];
  recommendedIds: number[]; // 시스템 추천: 중요 조건을 모두 충족한 후보를 인기순으로 recommendCount(남은 소개 수)명
}

/** 회원에게 소개한 목록(최근순). */
export async function listIntroductionsForAdmin(memberId: number): Promise<AdminIntroduction[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId },
    include: { target: { select: { profile: { select: { name: true, birthYear: true, region: true } } } } },
    orderBy: { id: "desc" },
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    targetId:  Number(r.targetId),
    name:      r.target.profile?.name ?? WITHDRAWN_NAME, // 프로필이 없는 것은 탈퇴한 회원뿐이다
    birthYear: r.target.profile?.birthYear ?? 0,
    region:    r.target.profile?.region ?? "",
    response:  r.response as IntroResponse,
    createdAt: r.createdAt,
  }));
}

/**
 * 소개할 수 있는 후보: 승인된 이성 회원 중 아직 소개하지 않은 분(한 번 소개한 분은 다시 나오지 않는다).
 * 정렬: 회원이 고른 중요 조건을 모두 충족한 분 먼저, 그 안에서 인기(받은 OK 수) 많은 순, 같으면 최근 가입순. 최대 limit 명.
 * 추천은 중요 조건을 모두 충족한 분만 대상이고, 회원이 중요 조건을 아직 고르지 않았으면 추천하지 않는다.
 * 운영진은 조건을 못 맞춘 분도 직접 고를 수 있지만 unmet 으로 이유를 보여 준다.
 */
export async function listIntroCandidates(memberId: number, gender: Gender, remaining: number, limit = 100): Promise<IntroCandidateList> {
  const seeker = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: { profile: true, prefPicks: true } });
  if (seeker?.profile == null) {
    return { seekerPicks: [], candidates: [], recommendedIds: [] };
  }

  const picks       = seeker.prefPicks.map((p) => p.prefKey);
  const seekerPicks = activePrefItems(seeker.profile, new Date().getFullYear()).filter((item) => picks.includes(item.key));
  const rows  = await prisma.memberAccount.findMany({
    where: {
      id:           { not: memberId },
      status:       MEMBER_STATUS.ACTIVE,
      profile:      { is: { gender: gender === "M" ? "F" : "M" } },
      introducedTo: { none: { memberId } },
    },
    include: { profile: true, photos: { where: { kind: { in: [PHOTO_KIND.FACE, PHOTO_KIND.STYLE] } }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } },
  });

  const oks = await prisma.matchIntroduction.groupBy({
    by:     ["targetId"],
    where:  { targetId: { in: rows.map((r) => r.id) }, response: INTRO_RESPONSE.OK },
    _count: { _all: true },
  });
  const okByTarget = new Map(oks.map((o) => [Number(o.targetId), o._count._all]));

  const all = rows.flatMap((r) => {
    if (r.profile === null) {
      return [];
    }

    const unmet = unmetPicks(picks, seeker.profile!, r.profile).map((key) => PREF_ITEMS.find((item) => item.key === key)!.label);

    return [{
      id:           Number(r.id),
      name:         r.profile.name,
      birthYear:    r.profile.birthYear,
      height:       r.profile.height,
      region:       r.profile.region,
      job:          r.profile.job,
      photos:       r.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
      okCount:      okByTarget.get(Number(r.id)) ?? 0,
      unmet,
    }];
  });

  all.sort((a, b) => Number(a.unmet.length > 0) - Number(b.unmet.length > 0) || b.okCount - a.okCount || b.id - a.id);

  const candidates     = all.slice(0, limit);
  const recommendedIds = picks.length === 0 ? [] : candidates.filter((c) => c.unmet.length === 0).slice(0, recommendCount(remaining)).map((c) => c.id);

  return { seekerPicks, candidates, recommendedIds };
}

export type CreateIntroResult = "ok" | "no_quota" | "invalid" | "duplicate";

/**
 * 운영진이 회원에게 상대 여러 명을 한 번에 소개한다. 이용권의 남은 소개 수가 상대 수 이상이어야 하고,
 * 둘 다 승인된 이성 회원이어야 하며, 같은 상대를 두 번 소개하지 않는다. 하나라도 어긋나면 아무도 소개하지 않는다.
 * 소개 수 확인과 생성을 한 트랜잭션에서 한다.
 */
export async function createIntroductions(memberId: number, targetIds: number[]): Promise<CreateIntroResult> {
  const ids = [...new Set(targetIds)];
  if (ids.length === 0) {
    return "invalid";
  }

  return prisma.$transaction(async (tx) => {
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

    if ((await tx.matchIntroduction.count({ where: { memberId, targetId: { in: ids } } })) > 0) {
      return "duplicate" as const;
    }

    if ((await computeQuota(tx, memberId)).remaining < ids.length) {
      return "no_quota" as const;
    }

    await tx.matchIntroduction.createMany({ data: ids.map((targetId) => ({ memberId, targetId })) });

    return "ok" as const;
  });
}
