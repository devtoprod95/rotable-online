import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_LIMITS, ORDER_KIND } from "@/features/payment/domain/payment";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { grantToMembers, type GrantInput } from "@/features/payment/server/repository";
import { notifyGrantResult } from "@/features/payment/server/grant-notify";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 운영진이 이용권(선호 조건 개수 포함)이나 매칭권(보유 수)을 직접 지급한다. 회원 상세(1명)와 회원 목록(여러 명)이 같이 쓴다.
 * body: { memberIds: number[], kind: "plan" | "match", reason: string,
 *         planId?: number, pickCount?: number, quantity?: number }
 * 승인 완료·심사 대기가 아닌 회원은 건너뛴다.
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const body   = await readJsonBody(request);
  const ids    = Array.isArray(body?.memberIds) ? [...new Set<number>(body.memberIds.map(Number))] : [];
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (ids.length === 0 || ids.length > GRANT_LIMITS.MEMBERS_MAX || ids.some((id) => !Number.isInteger(id) || id < 1)) {
    return apiFail(`지급할 회원을 1~${GRANT_LIMITS.MEMBERS_MAX}명 골라 주세요.`);
  }

  if (reason === "" || reason.length > GRANT_LIMITS.REASON_MAX) {
    return apiFail(`지급 명목을 1~${GRANT_LIMITS.REASON_MAX}자로 입력해 주세요.`);
  }

  let input: GrantInput;

  if (body?.kind === ORDER_KIND.PLAN) {
    const planId    = Number(body.planId);
    const pickCount = Number(body.pickCount ?? 0);

    if (!Number.isInteger(planId) || planId < 1) {
      return apiFail("이용권을 골라 주세요.");
    }

    if (!Number.isInteger(pickCount) || pickCount < 0 || pickCount > PREF_PICK_LIMIT.MAX) {
      return apiFail(`선호 조건 추가 개수는 0~${PREF_PICK_LIMIT.MAX}개로 정해 주세요.`);
    }

    input = { kind: ORDER_KIND.PLAN, planId, pickCount };
  } else if (body?.kind === ORDER_KIND.MATCH) {
    const quantity = Number(body.quantity);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > GRANT_LIMITS.QUANTITY_MAX) {
      return apiFail(`매칭권은 1~${GRANT_LIMITS.QUANTITY_MAX}장까지 지급할 수 있어요.`);
    }

    input = { kind: ORDER_KIND.MATCH, quantity };
  } else {
    return apiFail("이용권 또는 매칭권을 골라 주세요.");
  }

  const result = await grantToMembers(ids, input, reason, admin.adminId);
  if (result === "no_plan") {
    return apiFail("이용권을 찾을 수 없어요.", 404);
  }

  if (result.granted === 0) {
    return apiFail("승인 완료·심사 대기 회원에게만 지급할 수 있어요.", 409);
  }

  await notifyGrantResult(result);

  return apiSuccess({ granted: result.granted, skipped: result.skipped }, `${result.granted}명에게 지급했어요.${result.skipped > 0 ? ` 지급할 수 없는 상태의 ${result.skipped}명은 건너뛰었어요.` : ""}`);
}
