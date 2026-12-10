import "server-only";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { ORDER_KIND, ORDER_STATUS, type OrderKind } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { type AppliedTicket, applyHeldTickets } from "./match-tickets";
import { findLifetimeHolders } from "./quota";
import { type PlanRow, findPlan } from "./plans";

/** 운영진 지급(소개권·매칭권). */

// ───────────── 운영진 지급(소개권, 매칭권 보유 수) ─────────────

/** 지급 내용. 소개권은 한 장, 매칭권은 장수(보유 수)로 준다. 선호 조건 개수는 지급과 따로 회원 상세에서 바꾼다. */
export type GrantInput =
  | { kind: typeof ORDER_KIND.PLAN;  planId: number }
  | { kind: typeof ORDER_KIND.MATCH; quantity: number };

export interface GrantRow {
  id:        number;
  kind:      OrderKind;
  planName:  string | null;
  quantity:  number;
  reason:    string;
  adminName: string | null; // NULL = 시스템(오픈 기념 이벤트 등)
  createdAt: Date;
}

/** 소개권 지급 한 건: 지급 행과 0원·결제 완료 주문을 함께 만든다. 소개 수는 주문으로 계산된다. */
async function createPlanGrant(tx: Prisma.TransactionClient, memberId: number, plan: PlanRow, reason: string, adminId: number | null): Promise<void> {
  const grant = await tx.paymentGrant.create({
    data:   { memberId, kind: ORDER_KIND.PLAN, reason, adminId },
    select: { id: true },
  });

  await tx.paymentOrder.create({
    data: { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, grantId: grant.id, profileCount: plan.profileCount, amount: 0, status: ORDER_STATUS.CONFIRMED, confirmedAt: new Date() },
  });
}

/**
 * 승인 완료·심사 대기 회원들에게 지급한다(그 밖의 회원은 건너뛴다. 심사 대기 회원은 승인된 뒤에 쓴다). 지급한 수와 건너뛴 수를 돌려준다. 소개권이 없으면 "no_plan".
 * 평생소개권은 한 계정에 한 번만 준다: 이미 받은 회원은 건너뛰고 already 로 센다(재가입하면 새 계정이라 다시 받을 수 있다).
 * 매칭권은 지급 뒤 바로 보유분을 써서, 이미 서로 매칭 희망인데 매칭권이 없어 묶여 있던 회원을 풀어 준다.
 */
/** 지급 결과. skipped: 상태가 맞지 않아 건너뜀, already: 평생소개권을 이미 받아 건너뜀, planMembers: 소개권을 받은 회원, applied: 지급한 매칭권이 바로 쓰인 매칭(알림용). */
export interface GrantResult {
  granted:     number;
  skipped:     number;
  already:     number;
  planMembers: number[];
  applied:     AppliedTicket[];
}

export async function grantToMembers(memberIds: number[], input: GrantInput, reason: string, adminId: number): Promise<GrantResult | "no_plan"> {
  const plan = input.kind === ORDER_KIND.PLAN ? await findPlan(input.planId) : null;
  if (input.kind === ORDER_KIND.PLAN && plan === null) {
    return "no_plan";
  }

  const allowed = (await prisma.memberAccount.findMany({ where: { id: { in: memberIds }, status: { in: [MEMBER_STATUS.ACTIVE, MEMBER_STATUS.PENDING] } }, select: { id: true } })).map((m) => Number(m.id));

  // 평생소개권 확인과 지급을 한 트랜잭션에서 해, 동시에 눌러도 두 번 들어가지 않게 한다.
  const active = await prisma.$transaction(async (tx) => {
    const holders = plan?.unlimited ? await findLifetimeHolders(tx, allowed) : new Set<number>();
    const targets = allowed.filter((id) => !holders.has(id));

    for (const memberId of targets) {
      if (input.kind === ORDER_KIND.PLAN) {
        await createPlanGrant(tx, memberId, plan!, reason, adminId);
      } else {
        await tx.paymentGrant.create({ data: { memberId, kind: ORDER_KIND.MATCH, quantity: input.quantity, reason, adminId } });
      }
    }

    return targets;
  }, plan?.unlimited ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } : undefined);

  const applied: AppliedTicket[] = [];
  if (input.kind === ORDER_KIND.MATCH) {
    for (const memberId of active) {
      applied.push(...(await applyHeldTickets(memberId)));
    }
  }

  return { granted: active.length, skipped: memberIds.length - allowed.length, already: allowed.length - active.length, planMembers: input.kind === ORDER_KIND.PLAN ? active : [], applied };
}

/** 한 회원의 지급 내역(최근 순). 회원 주문 화면과 관리자 회원 상세가 같이 쓴다. */
export async function listGrantsForMember(memberId: number, take = 30): Promise<GrantRow[]> {
  const rows = await prisma.paymentGrant.findMany({
    where:   { memberId },
    include: { admin: { select: { name: true } }, orders: { take: 1, select: { plan: { select: { name: true } } } } }, // 소개권 지급의 내용은 연결된 주문이 원본이다
    orderBy: { id: "desc" },
    take,
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    kind:      r.kind as OrderKind,
    planName:  r.orders[0]?.plan?.name ?? null,
    quantity:  r.quantity,
    reason:    r.reason,
    adminName: r.admin?.name ?? null,
    createdAt: r.createdAt,
  }));
}
