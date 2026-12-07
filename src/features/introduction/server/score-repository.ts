import "server-only";
import { SCORE_ITEM, type ScoreItem } from "@/features/introduction/domain/match-score";
import { getRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { prisma } from "@/shared/server/prisma";

/**
 * 회원 점수 저장소(Prisma). 테이블명(match_score_entries)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 원본은 점수 변동 기록(match_score_entries)이고 member_accounts.match_score 는 합계 복사본이다.
 * 기록을 추가하면 DB 트리거가 합계에 같은 점수를 더한다. 그래서 여기서는 기록만 추가하고 합계를 직접 고치지 않는다.
 */

export interface ScoreEntryRow {
  id:        number;
  item:      ScoreItem;
  points:    number;
  reason:    string;
  adminName: string;
  from:      { id: number; name: string } | null; // 매칭 희망 받음(chosen): 매칭 희망을 보낸 회원. 소개 행에서 읽는다
  createdAt: Date;
}

export interface MemberScore {
  total:   number;
  entries: ScoreEntryRow[]; // 최근순 20건
}

export async function getMemberScore(memberId: number): Promise<MemberScore> {
  const [member, rows] = await Promise.all([
    prisma.memberAccount.findUnique({ where: { id: memberId }, select: { matchScore: true } }),
    prisma.matchScoreEntry.findMany({
      where:   { memberId },
      include: { admin: { select: { name: true } }, introduction: { select: { memberId: true, member: { select: { profile: { select: { name: true } } } } } } },
      orderBy: { id: "desc" },
      take:    20,
    }),
  ]);

  return {
    total:   member?.matchScore ?? 0,
    entries: rows.map((r) => ({
      id:        Number(r.id),
      item:      r.item as ScoreItem,
      points:    r.points,
      reason:    r.reason,
      adminName: r.item === SCORE_ITEM.CHOSEN ? "자동" : r.admin?.name ?? "-",
      from:      r.introduction ? { id: Number(r.introduction.memberId), name: r.introduction.member.profile?.name ?? WITHDRAWN_NAME } : null,
      createdAt: r.createdAt,
    })),
  };
}

/** 운영진이 점수를 올리거나 내린다(점수 기록 1건 추가). 없는 회원이면 "not_found". */
export async function addAdminScore(memberId: number, points: number, reason: string, adminId: number): Promise<"ok" | "not_found"> {
  const exists = await prisma.memberAccount.findUnique({ where: { id: memberId }, select: { id: true } });
  if (exists === null) {
    return "not_found";
  }

  await prisma.matchScoreEntry.create({ data: { memberId, item: SCORE_ITEM.ADMIN, points, reason, adminId } });

  return "ok";
}

type ScoreDb = Pick<typeof prisma, "matchScoreEntry">;

/**
 * 매칭 희망을 받은 회원(targetId)에게 추천 설정의 점수(match_settings.chosen_points)를 더한다. 0 이면 쌓지 않는다. introductionId 는 매칭 희망을 보낸 소개 행이다(보낸 회원 = 그 행의 member_id).
 * 소개 행 하나에 한 번만 생긴다(유니크). 매칭 희망 응답과 같은 트랜잭션에서 부른다. 합계는 DB 트리거가 같이 더한다.
 */
export async function addChosenScore(db: ScoreDb, introductionId: bigint | number, targetId: bigint | number): Promise<void> {
  const { chosenPoints } = await getRecommendSettings(); // 설정은 캐시에서 읽는다(트랜잭션 밖 값이어도 된다)
  if (chosenPoints === 0) {
    return;
  }

  await db.matchScoreEntry.createMany({
    data:           [{ memberId: targetId, item: SCORE_ITEM.CHOSEN, points: chosenPoints, reason: "", introductionId }],
    skipDuplicates: true,
  });
}
