import "server-only";
import { SCORE_ITEM, type ScoreItem } from "@/features/introduction/domain/match-score";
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
      include: { admin: { select: { name: true } } },
      orderBy: { id: "desc" },
      take:    20,
    }),
  ]);

  return {
    total:   member?.matchScore ?? 0,
    entries: rows.map((r) => ({ id: Number(r.id), item: r.item as ScoreItem, points: r.points, reason: r.reason, adminName: r.admin?.name ?? "-", createdAt: r.createdAt })),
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
