import "server-only";
import type { PurchaseKind } from "@/features/payment/domain/payment";
import { prisma } from "@/shared/server/prisma";

/**
 * 회수한 수량(payment_revocations)을 회원별로 합친다. 보유 매칭권·선호 조건 개수는 "지급 합계 - 여기서 구한 회수 합계"로 계산한다.
 * 회수 기록에는 종류·회원이 없어 지급(payment_purchases)을 거쳐 읽는다. memberIds 가 null 이면 전체 회원.
 * 다른 저장소 파일이 모두 읽으므로(순환 import 를 피하려고) prisma 만 쓴다.
 */
export async function sumRevokedByMember(kind: PurchaseKind, memberIds: number[] | null): Promise<Map<number, number>> {
  const rows = await prisma.paymentRevocation.findMany({
    where:  { purchase: { kind, ...(memberIds === null ? {} : { memberId: { in: memberIds } }) } },
    select: { quantity: true, purchase: { select: { memberId: true } } },
  });
  const map  = new Map<number, number>();

  for (const row of rows) {
    const memberId = Number(row.purchase.memberId);
    map.set(memberId, (map.get(memberId) ?? 0) + row.quantity);
  }

  return map;
}
