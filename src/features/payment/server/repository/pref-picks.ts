import "server-only";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PURCHASE_KIND } from "@/features/payment/domain/payment";
import { prisma } from "@/shared/server/prisma";
import { sumRevokedByMember } from "./revoked";

/**
 * 회원이 가진 선호 조건 개수. 저장하지 않고 지급에서 계산한다: 기본 PREF_PICK_LIMIT.DEFAULT + 선호 조건 추가 지급(payment_purchases, kind=pick)의 수량 합계 - 회수 수량 합계(payment_revocations), 최대 PREF_PICK_LIMIT.MAX.
 * 회원 쪽 저장소와 결제 쪽 저장소가 모두 읽으므로(순환 import 를 피하려고) 이 파일은 prisma 만 쓴다.
 * 없는 회원도 기본 개수를 돌려준다(호출하는 쪽이 회원 존재를 확인한다).
 */
export async function findPrefPickLimits(memberIds: number[]): Promise<Map<number, number>> {
  const [sums, revoked] = await Promise.all([
    prisma.paymentPurchase.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: PURCHASE_KIND.PICK }, _sum: { quantity: true } }),
    sumRevokedByMember(PURCHASE_KIND.PICK, memberIds),
  ]);
  const map = new Map<number, number>(memberIds.map((id) => [id, PREF_PICK_LIMIT.DEFAULT]));

  for (const row of sums) {
    map.set(Number(row.memberId), Math.min(PREF_PICK_LIMIT.MAX, PREF_PICK_LIMIT.DEFAULT + (row._sum.quantity ?? 0) - (revoked.get(Number(row.memberId)) ?? 0)));
  }

  return map;
}

export async function findPrefPickLimit(memberId: number): Promise<number> {
  return (await findPrefPickLimits([memberId])).get(memberId) ?? PREF_PICK_LIMIT.DEFAULT;
}
