import "server-only";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { PURCHASE_KIND } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { getMatchTicketBalance } from "./match-tickets";
import { sumRevokedByMember } from "./revoked";

/**
 * 지급한 매칭권·선호 조건 추가분을 되가져온다(회수). 돈은 오가지 않고 환불이 아니다(payment_revocations, 마이그레이션 066).
 * 지급 한 건에 한 번만, 그 지급의 수량 이하로 회수한다. 소개권 지급은 회수하지 않는다(환불을 쓴다).
 * - 매칭권: 이미 매칭에 쓴 장은 회수할 수 없다. 지금 보유한 장수(남은 장수)까지만 회수한다.
 * - 선호 조건: 회수한 뒤의 개수가 회원이 이미 고른 조건 수(member_pref_picks)보다 작아지면 회수할 수 없다(회원이 먼저 풀어야 한다).
 */
export type RevokeResult =
  | "ok"
  | "not_found"
  | "not_revocable" // 소개권 지급
  | "already"       // 이미 회수한 지급
  | "too_many"      // 지급 수량보다 많이 회수하려 함
  | { held: number }  // 매칭권: 지금 남은 장수보다 많이 회수하려 함
  | { picks: number }; // 선호 조건: 회원이 이미 고른 수(이보다 적은 개수가 되면 안 된다)

export async function revokePurchase(purchaseId: number, quantity: number, reason: string, adminId: number): Promise<RevokeResult> {
  const purchase = await prisma.paymentPurchase.findUnique({ where: { id: purchaseId }, select: { memberId: true, kind: true, quantity: true, revocation: { select: { id: true } } } });
  if (purchase === null) {
    return "not_found";
  }
  if (purchase.kind !== PURCHASE_KIND.MATCH && purchase.kind !== PURCHASE_KIND.PICK) {
    return "not_revocable";
  }
  if (purchase.revocation !== null) {
    return "already";
  }
  if (quantity > purchase.quantity) {
    return "too_many";
  }

  const memberId = Number(purchase.memberId);

  // 매칭권은 남은 장수(getMatchTicketBalance)를 넘겨 회수하지 못한다. 확인과 기록 사이에 매칭권이 쓰이면 남은 수는 0 아래로 내려가지 않고 0 으로 계산된다.
  if (purchase.kind === PURCHASE_KIND.MATCH) {
    const { remaining } = await getMatchTicketBalance(memberId);
    if (quantity > remaining) {
      return { held: remaining };
    }
  }

  try {
    return await prisma.$transaction(async (tx) => {
      if (purchase.kind === PURCHASE_KIND.PICK) {
        // 회수한 뒤의 선호 조건 개수 = 기본 + 지급 합계 - 회수 합계 - 이번 회수(최대 개수 이하). 계산 규칙은 pref-picks.ts 와 같다.
        const [sum, revoked, picked] = await Promise.all([
          tx.paymentPurchase.aggregate({ where: { memberId, kind: PURCHASE_KIND.PICK }, _sum: { quantity: true } }),
          sumRevokedByMember(PURCHASE_KIND.PICK, [memberId]),
          tx.memberPrefPick.count({ where: { memberId } }),
        ]);
        const after = Math.min(PREF_PICK_LIMIT.MAX, PREF_PICK_LIMIT.DEFAULT + (sum._sum.quantity ?? 0) - (revoked.get(memberId) ?? 0) - quantity);
        if (after < picked) {
          return { picks: picked };
        }
      }

      await tx.paymentRevocation.create({ data: { purchaseId, quantity, reason, adminId } });

      return "ok" as const;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return "already";
    }
    throw error;
  }
}
