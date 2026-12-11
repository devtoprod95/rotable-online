import "server-only";
import { MEMBER_STATUS, PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_KIND, ORDER_KIND, ORDER_STATUS, type GrantKind, type PayMethod } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { type AppliedTicket, applyHeldTickets } from "./match-tickets";
import { findLifetimeHolders } from "./quota";
import { findPrefPickLimits } from "./pref-picks";
import { type PlanRow, findPlan } from "./plans";

/** 운영진 지급(소개권·매칭권·선호 조건 추가). */

// ───────────── 운영진 지급(소개권, 매칭권 보유 수, 선호 조건 추가 개수) ─────────────

/** 지급 내용. 소개권은 한 장, 매칭권은 장수(보유 수), 선호 조건은 추가 개수로 준다. */
export type GrantInput =
  | { kind: typeof GRANT_KIND.PLAN;  planId: number }
  | { kind: typeof GRANT_KIND.MATCH; quantity: number }
  | { kind: typeof GRANT_KIND.PICK;  quantity: number };

/** 이 지급으로 회원 한 명에게서 받은 돈(매출의 원본은 payment_grants). 무료 지급은 amount 0·method free. */
export interface GrantPay {
  amount: number;
  method: PayMethod;
}

export interface GrantRow {
  id:        number;
  kind:      GrantKind;
  planName:  string | null;
  quantity:  number;
  reason:    string;
  amount:    number;
  method:    string;
  adminName: string | null; // NULL = 시스템(오픈 기념 이벤트 등)
  createdAt: Date;
}

/** 직렬화 트랜잭션이 동시 실행과 부딪혀 실패하면(P2034) 다시 시도한다. 다시 할 때 트랜잭션 안의 확인(최대 개수 등)도 새로 한다. */
async function withSerializableRetry<T>(run: () => Promise<T>, tries = 3): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (attempt >= tries || !(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2034") {
        throw error;
      }
    }
  }
}

/** 소개권 지급 한 건: 지급 행과 0원·결제 완료 주문을 함께 만든다. 소개 수는 주문으로 계산된다. */
async function createPlanGrant(tx: Prisma.TransactionClient, memberId: number, plan: PlanRow, reason: string, adminId: number | null, pay: GrantPay): Promise<void> {
  const grant = await tx.paymentGrant.create({
    data:   { memberId, kind: GRANT_KIND.PLAN, reason, adminId, ...pay },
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
/** 지급 결과. skipped: 상태가 맞지 않아 건너뜀, already: 평생소개권을 이미 받아 건너뜀, capped: 선호 조건이 최대 개수를 넘어 건너뜀, planMembers: 소개권을 받은 회원, applied: 지급한 매칭권이 바로 쓰인 매칭(알림용). */
export interface GrantResult {
  granted:     number;
  skipped:     number;
  already:     number;
  capped:      number;
  planMembers: number[];
  applied:     AppliedTicket[];
}

export async function grantToMembers(memberIds: number[], input: GrantInput, reason: string, adminId: number, pay: GrantPay): Promise<GrantResult | "no_plan"> {
  const plan = input.kind === ORDER_KIND.PLAN ? await findPlan(input.planId) : null;
  if (input.kind === ORDER_KIND.PLAN && plan === null) {
    return "no_plan";
  }

  const allowed = (await prisma.memberAccount.findMany({ where: { id: { in: memberIds }, status: { in: [MEMBER_STATUS.ACTIVE, MEMBER_STATUS.PENDING] } }, select: { id: true } })).map((m) => Number(m.id));

  // 평생소개권·선호 조건 최대 개수 확인과 지급을 한 트랜잭션(직렬화)에서 해, 동시에 눌러도 두 번 들어가거나 최대 개수를 넘지 않게 한다.
  // 직렬화 충돌(P2034)이 나면 처음부터 다시 확인한다(세 번까지).
  const active = await withSerializableRetry(() => prisma.$transaction(async (tx) => {
    const holders = plan?.unlimited ? await findLifetimeHolders(tx, allowed) : new Set<number>();
    // 선호 조건은 최대 개수를 넘기지 않는다: 지금 개수 + 추가 개수가 넘는 회원은 건너뛴다.
    const limits  = input.kind === GRANT_KIND.PICK ? await findPrefPickLimits(allowed) : new Map<number, number>();
    const targets = allowed.filter((id) => !holders.has(id) && (input.kind !== GRANT_KIND.PICK || (limits.get(id) ?? PREF_PICK_LIMIT.DEFAULT) + input.quantity <= PREF_PICK_LIMIT.MAX));

    for (const memberId of targets) {
      if (input.kind === GRANT_KIND.PLAN) {
        await createPlanGrant(tx, memberId, plan!, reason, adminId, pay);
      } else {
        await tx.paymentGrant.create({ data: { memberId, kind: input.kind, quantity: input.quantity, reason, adminId, ...pay } });
      }
    }

    return { targets, capped: input.kind === GRANT_KIND.PICK ? allowed.length - targets.length : 0 };
  }, plan?.unlimited || input.kind === GRANT_KIND.PICK ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } : undefined));

  const applied: AppliedTicket[] = [];
  if (input.kind === GRANT_KIND.MATCH) {
    for (const memberId of active.targets) {
      applied.push(...(await applyHeldTickets(memberId)));
    }
  }

  return {
    granted:     active.targets.length,
    skipped:     memberIds.length - allowed.length,
    already:     input.kind === GRANT_KIND.PICK ? 0 : allowed.length - active.targets.length,
    capped:      active.capped,
    planMembers: input.kind === GRANT_KIND.PLAN ? active.targets : [],
    applied,
  };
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
    kind:      r.kind as GrantKind,
    planName:  r.orders[0]?.plan?.name ?? null,
    quantity:  r.quantity,
    reason:    r.reason,
    amount:    r.amount,
    method:    r.method,
    adminName: r.admin?.name ?? null,
    createdAt: r.createdAt,
  }));
}

/**
 * 지급의 받은 금액·결제수단을 고친다(매출의 원본을 바로잡는 유일한 경로. 소개권·매칭권·선호 조건 내용은 그대로다). 지급이 없으면 false.
 * 주문의 amount 는 0 그대로 둔다(금액의 원본은 지급 한 곳).
 */
export async function updateGrantPay(id: number, pay: GrantPay): Promise<boolean> {
  const { count } = await prisma.paymentGrant.updateMany({ where: { id }, data: pay });

  return count > 0;
}
