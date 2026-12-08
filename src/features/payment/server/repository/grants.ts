import "server-only";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { ORDER_KIND, ORDER_STATUS, type OrderKind } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { type AppliedTicket, applyHeldTickets } from "./match-tickets";
import { type PlanRow, findPlan } from "./plans";

/** 운영진 지급(이용권·매칭권). */

// ───────────── 운영진 지급(이용권+선호 조건 개수, 매칭권 보유 수) ─────────────

/** 지급 내용. 이용권은 선호 조건 추가 개수까지 묶어 주고, 매칭권은 장수(보유 수)로 준다. */
export type GrantInput =
  | { kind: typeof ORDER_KIND.PLAN;  planId: number; pickCount: number }
  | { kind: typeof ORDER_KIND.MATCH; quantity: number };

export interface GrantRow {
  id:        number;
  kind:      OrderKind;
  planName:  string | null;
  pickCount: number;
  quantity:  number;
  reason:    string;
  adminName: string | null; // NULL = 시스템(오픈 기념 이벤트 등)
  createdAt: Date;
}

/** 이용권 지급 한 건: 지급 행과 0원·결제 완료 주문을 함께 만든다. 소개 수·선호 조건 개수는 기존처럼 주문으로 계산된다. */
async function createPlanGrant(tx: Prisma.TransactionClient, memberId: number, plan: PlanRow, pickCount: number, reason: string, adminId: number | null): Promise<void> {
  const grant = await tx.paymentGrant.create({
    data:   { memberId, kind: ORDER_KIND.PLAN, reason, adminId },
    select: { id: true },
  });

  await tx.paymentOrder.create({
    data: { memberId, kind: ORDER_KIND.PLAN, planId: plan.id, grantId: grant.id, profileCount: plan.profileCount, pickCount, amount: 0, status: ORDER_STATUS.CONFIRMED, confirmedAt: new Date() },
  });
}

/**
 * 승인 완료·심사 대기 회원들에게 지급한다(그 밖의 회원은 건너뛴다. 심사 대기 회원은 승인된 뒤에 쓴다). 지급한 수와 건너뛴 수를 돌려준다. 이용권이 없으면 "no_plan".
 * 매칭권은 지급 뒤 바로 보유분을 써서, 이미 서로 매칭 희망인데 매칭권이 없어 묶여 있던 회원을 풀어 준다.
 */
/** 지급 결과. planMembers: 이용권을 받은 회원, applied: 지급한 매칭권이 바로 쓰인 매칭(알림용). */
export interface GrantResult {
  granted:     number;
  skipped:     number;
  planMembers: number[];
  applied:     AppliedTicket[];
}

export async function grantToMembers(memberIds: number[], input: GrantInput, reason: string, adminId: number): Promise<GrantResult | "no_plan"> {
  const plan = input.kind === ORDER_KIND.PLAN ? await findPlan(input.planId) : null;
  if (input.kind === ORDER_KIND.PLAN && plan === null) {
    return "no_plan";
  }

  const active = (await prisma.memberAccount.findMany({ where: { id: { in: memberIds }, status: { in: [MEMBER_STATUS.ACTIVE, MEMBER_STATUS.PENDING] } }, select: { id: true } })).map((m) => Number(m.id));

  await prisma.$transaction(async (tx) => {
    for (const memberId of active) {
      if (input.kind === ORDER_KIND.PLAN) {
        await createPlanGrant(tx, memberId, plan!, input.pickCount, reason, adminId);
      } else {
        await tx.paymentGrant.create({ data: { memberId, kind: ORDER_KIND.MATCH, quantity: input.quantity, reason, adminId } });
      }
    }
  });

  const applied: AppliedTicket[] = [];
  if (input.kind === ORDER_KIND.MATCH) {
    for (const memberId of active) {
      applied.push(...(await applyHeldTickets(memberId)));
    }
  }

  return { granted: active.length, skipped: memberIds.length - active.length, planMembers: input.kind === ORDER_KIND.PLAN ? active : [], applied };
}

/** 한 회원의 지급 내역(최근 순). 회원 주문 화면과 관리자 회원 상세가 같이 쓴다. */
export async function listGrantsForMember(memberId: number, take = 30): Promise<GrantRow[]> {
  const rows = await prisma.paymentGrant.findMany({
    where:   { memberId },
    include: { admin: { select: { name: true } }, orders: { take: 1, select: { pickCount: true, plan: { select: { name: true } } } } }, // 이용권 지급의 내용은 연결된 주문이 원본이다
    orderBy: { id: "desc" },
    take,
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    kind:      r.kind as OrderKind,
    planName:  r.orders[0]?.plan?.name ?? null,
    pickCount: r.orders[0]?.pickCount ?? 0,
    quantity:  r.quantity,
    reason:    r.reason,
    adminName: r.admin?.name ?? null,
    createdAt: r.createdAt,
  }));
}
