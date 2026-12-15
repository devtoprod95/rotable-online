import "server-only";
import { ACTIVE_MEMBER_STATUSES } from "@/features/member/domain/member-options";
import { INTRO_RESPONSE, INTRO_SOURCE } from "@/features/payment/domain/payment";
import type { FeedStats } from "@/features/marketing/domain/feed";
import { Prisma } from "@/generated/prisma/client";
import { getSchema, prisma } from "@/shared/server/prisma";

/** 홍보 피드 현황 숫자. 저장하지 않고 원본(member_accounts · match_introductions)에서 매번 센다. */
export async function getFeedStats(): Promise<FeedStats> {
  // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다.
  const schema = Prisma.raw(`"${getSchema()}"`);
  const [activeMembers, introductions, mutual] = await Promise.all([
    prisma.memberAccount.count({ where: { status: { in: [...ACTIVE_MEMBER_STATUSES] } } }),
    prisma.matchIntroduction.count({ where: { source: INTRO_SOURCE.ADMIN } }),
    // 서로 매칭 희망 = 양쪽 행이 모두 ok. 한 쌍을 한 번만 센다(a.member_id < a.target_id).
    prisma.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(*) AS n
        FROM ${schema}.match_introductions a
        JOIN ${schema}.match_introductions b ON b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK}
       WHERE a.response = ${INTRO_RESPONSE.OK}
         AND a.member_id < a.target_id
    `,
  ]);

  return { activeMembers, introductions, mutualPairs: Number(mutual[0]?.n ?? 0) };
}
