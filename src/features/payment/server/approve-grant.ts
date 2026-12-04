import "server-only";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_LIMITS, ORDER_KIND } from "@/features/payment/domain/payment";
import { grantToMembers } from "@/features/payment/server/repository";
import { notifyGrantResult } from "@/features/payment/server/grant-notify";

/** 승인과 함께 지급할 내용(승인 API 의 body.grant). */
export interface ApproveGrantInput {
  planId?:        number;
  pickCount?:     number;
  matchQuantity?: number;
  reason:         string;
}

/** body.grant 를 검사한다. 없으면 null(지급 안 함), 잘못됐으면 "invalid". */
export function parseApproveGrant(value: unknown): ApproveGrantInput | null | "invalid" {
  if (value === undefined || value === null) {
    return null;
  }

  const g      = value as Record<string, unknown>;
  const reason = typeof g.reason === "string" ? g.reason.trim() : "";
  const plan   = g.planId === undefined ? undefined : Number(g.planId);
  const picks  = g.pickCount === undefined ? 0 : Number(g.pickCount);
  const qty    = g.matchQuantity === undefined ? undefined : Number(g.matchQuantity);

  if (reason === "" || reason.length > GRANT_LIMITS.REASON_MAX || (plan === undefined && qty === undefined)) {
    return "invalid";
  }

  if (plan !== undefined && (!Number.isInteger(plan) || plan < 1 || !Number.isInteger(picks) || picks < 0 || picks > PREF_PICK_LIMIT.MAX)) {
    return "invalid";
  }

  if (qty !== undefined && (!Number.isInteger(qty) || qty < 1 || qty > GRANT_LIMITS.QUANTITY_MAX)) {
    return "invalid";
  }

  return { ...(plan === undefined ? {} : { planId: plan, pickCount: picks }), ...(qty === undefined ? {} : { matchQuantity: qty }), reason };
}

/** 방금 승인한 회원들에게 지급한다. 이용권이 없어서 못 준 경우 false. */
export async function applyApproveGrant(memberIds: number[], grant: ApproveGrantInput, adminId: number): Promise<boolean> {
  if (grant.planId !== undefined) {
    const result = await grantToMembers(memberIds, { kind: ORDER_KIND.PLAN, planId: grant.planId, pickCount: grant.pickCount ?? 0 }, grant.reason, adminId);
    if (result === "no_plan") {
      return false;
    }
    await notifyGrantResult(result);
  }

  if (grant.matchQuantity !== undefined) {
    const result = await grantToMembers(memberIds, { kind: ORDER_KIND.MATCH, quantity: grant.matchQuantity }, grant.reason, adminId);
    if (result !== "no_plan") {
      await notifyGrantResult(result);
    }
  }

  return true;
}
