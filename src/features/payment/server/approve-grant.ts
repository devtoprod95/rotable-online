import "server-only";
import { PURCHASE_KIND, PURCHASE_LIMITS, isPayMethod, type PayMethod } from "@/features/payment/domain/payment";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { parseGrantPay } from "@/features/payment/server/grant-pay";
import { grantToMembers } from "@/features/payment/server/repository";
import { notifyGrantResult } from "@/features/payment/server/grant-notify";

/**
 * 승인과 함께 지급할 내용(승인 API 의 body.grant). 소개권·매칭권·선호 조건 추가는 각각 자기 금액(회원 1명당 원)을 가지고,
 * 결제수단·명목은 한 번만 고른다(승인 때의 지급은 보통 한 번의 결제). 지급은 상품마다 한 행씩 따로 저장돼 상품별 매출이 정확하다.
 */
export interface ApproveGrantInput {
  plan?:   { planId: number; amount: number };
  match?:  { quantity: number; amount: number };
  pick?:   { quantity: number; amount: number };
  reason:  string;
  method:  PayMethod;
}

/** body.grant 를 검사한다. 없으면 null(지급 안 함), 잘못됐으면 "invalid". */
export function parseApproveGrant(value: unknown): ApproveGrantInput | null | "invalid" {
  if (value === undefined || value === null) {
    return null;
  }

  const g      = value as Record<string, unknown>;
  const reason = typeof g.reason === "string" ? g.reason.trim() : "";
  const has    = (key: string): boolean => g[key] !== undefined && g[key] !== null;
  const num    = (key: string): number => Number(g[key]);
  const pay    = (key: string) => parseGrantPay({ amount: g[key] ?? 0, method: g.method });

  if (reason === "" || reason.length > PURCHASE_LIMITS.REASON_MAX || !isPayMethod(g.method) || (!has("planId") && !has("matchQuantity") && !has("pickQuantity"))) {
    return "invalid";
  }

  const out: ApproveGrantInput = { reason, method: g.method };

  if (has("planId")) {
    const planId = num("planId");
    const p      = pay("planAmount");

    if (!Number.isInteger(planId) || planId < 1 || p === null) {
      return "invalid";
    }

    out.plan = { planId, amount: p.amount };
  }

  if (has("matchQuantity")) {
    const quantity = num("matchQuantity");
    const p        = pay("matchAmount");

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > PURCHASE_LIMITS.QUANTITY_MAX || p === null) {
      return "invalid";
    }

    out.match = { quantity, amount: p.amount };
  }

  if (has("pickQuantity")) {
    const quantity = num("pickQuantity");
    const p        = pay("pickAmount");

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > PREF_PICK_LIMIT.MAX - PREF_PICK_LIMIT.DEFAULT || p === null) {
      return "invalid";
    }

    out.pick = { quantity, amount: p.amount };
  }

  return out;
}

/** 방금 승인한 회원들에게 지급한다. 소개권이 없어서 못 준 경우 false. */
export async function applyApproveGrant(memberIds: number[], grant: ApproveGrantInput, adminId: number): Promise<boolean> {
  if (grant.plan !== undefined) {
    const result = await grantToMembers(memberIds, { kind: PURCHASE_KIND.PLAN, planId: grant.plan.planId }, grant.reason, adminId, { amount: grant.plan.amount, method: grant.method });
    if (result === "no_plan") {
      return false;
    }
    await notifyGrantResult(result);
  }

  if (grant.match !== undefined) {
    const result = await grantToMembers(memberIds, { kind: PURCHASE_KIND.MATCH, quantity: grant.match.quantity }, grant.reason, adminId, { amount: grant.match.amount, method: grant.method });
    if (result !== "no_plan") {
      await notifyGrantResult(result);
    }
  }

  if (grant.pick !== undefined) {
    await grantToMembers(memberIds, { kind: PURCHASE_KIND.PICK, quantity: grant.pick.quantity }, grant.reason, adminId, { amount: grant.pick.amount, method: grant.method });
  }

  return true;
}
