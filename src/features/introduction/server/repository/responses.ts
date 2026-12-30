import "server-only";
import { MEMBER_STATUS, WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { compareByUrgency, mineVisibleSince } from "@/features/introduction/domain/introduction-rules";
import { INTRO_RESPONSE, INTRO_RETURN, INTRO_SOURCE, type IntroResponse } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { addChosenScore } from "@/features/introduction/server/score-repository";
import { type IntroProfile, PROFILE_INCLUDE, toIntroProfile } from "./member-view";

/** 회원의 응답(매칭 희망·패스)과 매칭 탭 숫자. */

/** 내가 선택한(OK 한) 분. mutual 이 true 이면 상대도 나를 OK 한 것(서로 OK)이다. 상대가 패스했거나 아직 답하지 않은 것은 구분해 알려 주지 않는다. */
export interface MyChoice {
  id:        number;
  withdrawn: boolean;
  name:      string;
  birthYear: number;
  region:    string;
  job:       string;
  photoId:   number | null; // 첫 사진(얼굴 사진)
  mutual:    boolean;
  passed:    boolean;       // 상대가 패스함(내 매칭 희망에 패스로 답함)
  chosenAt:  Date | null;   // 내가 OK 한 시각
  profile:   IntroProfile | null; // 받은 소개와 같은 프로필. 탈퇴했으면 null
}

/** 최근 패스 건수. 직접 답한 건과 기한 처리된 건을 합산하고 프로필 노출 기간은 늘리지 않는다. */
export function countRecentPasses(memberId: number): Promise<number> {
  const since = mineVisibleSince();

  return prisma.matchIntroduction.count({
    where: {
      memberId,
      response: INTRO_RESPONSE.OK,
      OR: [
        { returnedReason: INTRO_RETURN.NO_REPLY, returnedAt: { gte: since } },
        { returnedAt: null, target: { introductions: { some: { targetId: memberId, response: INTRO_RESPONSE.PASS, respondedAt: { gte: since } } } } },
      ],
    },
  });
}

/** 내가 선택한 분: 내가 OK 한 소개. 최근에 고른 순. 서로 OK·패스는 상대가 나에게 보낸 행(상대→나)의 response 로 판정한다(저장하지 않는다). */
export async function listMyChoices(memberId: number): Promise<MyChoice[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId, returnedAt: null, response: INTRO_RESPONSE.OK, respondedAt: { gte: mineVisibleSince() } },
    include: { target: { include: PROFILE_INCLUDE } },
    orderBy: { id: "desc" },
  });
  const back = rows.length === 0 ? [] : await prisma.matchIntroduction.findMany({
    where:  { memberId: { in: rows.map((r) => r.targetId) }, targetId: memberId, returnedAt: null, response: { in: [INTRO_RESPONSE.OK, INTRO_RESPONSE.PASS] } },
    select: { memberId: true, response: true },
  });
  const answer = new Map(back.map((b) => [Number(b.memberId), b.response]));

  const choices = rows.map((row) => ({
    id:        Number(row.id),
    withdrawn: row.target.profile === null,
    name:      row.target.profile?.name ?? WITHDRAWN_NAME,
    birthYear: row.target.profile?.birthYear ?? 0,
    region:    row.target.profile?.region ?? "",
    job:       row.target.profile?.job ?? "",
    photoId:   row.target.photos[0] ? Number(row.target.photos[0].id) : null,
    mutual:    answer.get(Number(row.targetId)) === INTRO_RESPONSE.OK,
    passed:    answer.get(Number(row.targetId)) === INTRO_RESPONSE.PASS,
    chosenAt:  row.respondedAt,
    profile:   toIntroProfile(row.target),
  }));

  // 이 탭에는 답하지 않으면 정지되는 항목이 없다(no_reply_* 는 받은 소개·나를 선택한 분 탭). 그래서 기한은 없고(compareByUrgency 는 최근 순), 상대가 패스한 분은 맨 뒤로 보낸다.
  return choices.sort((a, b) => Number(a.passed) - Number(b.passed) || compareByUrgency({ deadline: null, at: a.chosenAt }, { deadline: null, at: b.chosenAt }) || b.id - a.id);
}

/** 매칭 탭을 열었을 때 새 소개·나를 선택한 분을 "확인함"으로 바꾼다. 홈의 N 표시가 이 값으로 정해진다. */
export async function markMatchesSeen(memberId: number): Promise<void> {
  const now = new Date();

  await prisma.$transaction([
    prisma.matchIntroduction.updateMany({ where: { memberId, seenAt: null }, data: { seenAt: now } }),
    prisma.matchIntroduction.updateMany({ where: { targetId: memberId, response: INTRO_RESPONSE.OK, chosenSeenAt: null }, data: { chosenSeenAt: now } }),
  ]);
}

export interface MatchCounts {
  mutual:   { count: number; hasNew: boolean }; // 서로 매칭 희망
  received: { count: number; hasNew: boolean }; // 받은 소개(아직 답하지 않음, 나를 먼저 매칭 희망한 분 제외)
  chosenMe: { count: number; hasNew: boolean }; // 나를 선택한 분(서로 매칭 희망·내가 패스한 분 제외)
  mine:     { count: number; hasNew: boolean }; // 내가 선택한 분(서로 매칭 희망 제외, 상대의 답을 기다림). 확인 상태를 따로 두지 않아 hasNew 는 항상 false
}

/**
 * 매칭 탭 4개의 개수와 새 항목 여부. 한 사람은 한 탭에만 들어간다. 목록 함수(listNewIntroductions·listChosenMe·listMyChoices)와 같은 규칙이다.
 * 서로 매칭 희망 여부는 저장하지 않고 양쪽 행의 response 로 판정한다. 새 항목은 seenAt·chosenSeenAt 으로 판정한다.
 */
export async function getMatchCounts(memberId: number): Promise<MatchCounts> {
  const [mineRows, chosenRows] = await Promise.all([
    prisma.matchIntroduction.findMany({ where: { memberId, returnedAt: null }, select: { targetId: true, response: true, seenAt: true, respondedAt: true } }),
    prisma.matchIntroduction.findMany({ where: { targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK }, select: { memberId: true, chosenSeenAt: true, member: { select: { status: true } } } }),
  ]);
  const mineSince  = mineVisibleSince(); // 내가 선택한 분: 매칭 희망을 보낸 지 NO_REPLY_DAYS 일 안의 것만(listMyChoices 와 같은 규칙)
  const myResponse = new Map(mineRows.map((r) => [Number(r.targetId), r.response]));
  const choseMe    = new Set(chosenRows.map((r) => Number(r.memberId)));
  const mutualRows = chosenRows.filter((r) => myResponse.get(Number(r.memberId)) === INTRO_RESPONSE.OK);
  const onlyRows   = chosenRows.filter((r) => { const res = myResponse.get(Number(r.memberId)); return (res === undefined || res === INTRO_RESPONSE.NONE) && r.member.status !== MEMBER_STATUS.SUSPENDED; }); // listChosenMe 와 같이 정지된 분은 뺀다
  const received   = mineRows.filter((r) => r.response === INTRO_RESPONSE.NONE && !choseMe.has(Number(r.targetId)));
  const waiting    = mineRows.filter((r) => r.response === INTRO_RESPONSE.OK && !choseMe.has(Number(r.targetId)) && r.respondedAt !== null && r.respondedAt >= mineSince);

  return {
    mutual:   { count: mutualRows.length, hasNew: mutualRows.some((r) => r.chosenSeenAt === null) },
    received: { count: received.length,   hasNew: received.some((r) => r.seenAt === null) },
    chosenMe: { count: onlyRows.length,   hasNew: onlyRows.some((r) => r.chosenSeenAt === null) },
    mine:     { count: waiting.length,    hasNew: false },
  };
}

/**
 * 하단 매칭 탭의 새 알림 수: 확인하지 않은 새 소개 + 나를 선택한 분(서로 OK 포함).
 * 판정은 홈·매칭 탭의 N 표시와 같은 seenAt·chosenSeenAt 이다.
 */
export async function countNewMatches(memberId: number): Promise<number> {
  const [introductions, chosen] = await Promise.all([
    prisma.matchIntroduction.count({ where: { memberId, returnedAt: null, response: INTRO_RESPONSE.NONE, seenAt: null } }),
    prisma.matchIntroduction.count({ where: { targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK, chosenSeenAt: null, member: { status: { not: MEMBER_STATUS.SUSPENDED } } } }),
  ]);

  return introductions + chosen;
}

/**
 * 새로 도착한 소개에 OK 또는 패스로 답한다. 아직 답하지 않은 내 소개일 때만 바뀐다. 탈퇴한 회원에게는 OK 를 보낼 수 없다(패스로 정리만 한다).
 * OK(매칭 희망)면 받은 상대에게 점수를 더한다(addChosenScore, 같은 트랜잭션).
 * 바뀌었으면 소개받은 상대(targetId)를, 바뀌지 않았으면 null 을 돌려준다.
 */
export async function respondToIntroduction(id: number, memberId: number, response: IntroResponse): Promise<number | null> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.matchIntroduction.updateMany({
      where: {
        id,
        memberId,
        returnedAt: null,
        response: INTRO_RESPONSE.NONE,
        ...(response === INTRO_RESPONSE.OK ? { target: { status: { not: MEMBER_STATUS.WITHDRAWN } } } : {}),
      },
      data:  { response, respondedAt: new Date() },
    });

    if (count === 0) {
      return null;
    }

    const row = await tx.matchIntroduction.findUnique({ where: { id }, select: { targetId: true } });
    if (row === null) {
      return null;
    }

    if (response === INTRO_RESPONSE.OK) {
      await addChosenScore(tx, id, row.targetId);
    }

    return Number(row.targetId);
  });
}

export type ChosenRespondResult = { ok: true; partnerId: number } | { ok: false; reason: "not_found" | "answered" | "withdrawn" };

/**
 * 나를 선택한 분에게 매칭 희망 또는 패스로 답한다. chosenId 는 상대가 나를 매칭 희망한 행이다.
 * 운영진이 그분을 나에게도 소개했다면(아직 답하지 않은 행) 그 행에 답하고, 없으면 source=reply 행을 새로 만든다(소개 수를 쓰지 않는다).
 * 답은 한 번만 할 수 있다. 답하면 그 행을 확인한 것으로 표시한다.
 */
export async function respondToChosen(chosenId: number, memberId: number, response: IntroResponse): Promise<ChosenRespondResult> {
  const chosen = await prisma.matchIntroduction.findFirst({
    where:  { id: chosenId, targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK },
    select: { memberId: true, member: { select: { status: true } } },
  });
  if (chosen === null) {
    return { ok: false, reason: "not_found" };
  }
  if (response === INTRO_RESPONSE.OK && chosen.member.status === MEMBER_STATUS.WITHDRAWN) {
    return { ok: false, reason: "withdrawn" };
  }

  const partnerId = chosen.memberId;
  const now       = new Date();

  try {
    const done = await prisma.$transaction(async (tx) => {
      // 자동 패스와 같은 순서로 잠근다. 기한 정리가 먼저 끝났으면 새 응답을 만들지 않는다.
      const { count } = await tx.matchIntroduction.updateMany({
        where: { id: chosenId, targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK },
        data:  { chosenSeenAt: now },
      });
      if (count === 0) {
        return false;
      }

      const existing = await tx.matchIntroduction.findUnique({ where: { memberId_targetId: { memberId: BigInt(memberId), targetId: partnerId } }, select: { id: true, response: true } });
      if (existing !== null && existing.response !== INTRO_RESPONSE.NONE) {
        return false;
      }

      const mine = existing === null
        ? await tx.matchIntroduction.create({ data: { memberId, targetId: partnerId, response, respondedAt: now, seenAt: now, source: INTRO_SOURCE.REPLY }, select: { id: true } })
        : await tx.matchIntroduction.update({ where: { id: existing.id }, data: { response, respondedAt: now, seenAt: now }, select: { id: true } });
      if (response === INTRO_RESPONSE.OK) {
        await addChosenScore(tx, mine.id, partnerId); // 나를 선택한 분도 내 매칭 희망을 받은 것이라 점수가 쌓인다
      }

      return true;
    });

    return done ? { ok: true, partnerId: Number(partnerId) } : { ok: false, reason: "answered" };
  } catch (error) {
    // 같은 순간에 두 번 눌러 행이 이미 생긴 경우
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "answered" };
    }
    throw error;
  }
}
