import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PURCHASE_LIMITS, PURCHASE_KIND } from "@/features/payment/domain/payment";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { grantToMembers, type PurchaseInput } from "@/features/payment/server/repository";
import { notifyGrantResult } from "@/features/payment/server/grant-notify";
import { parseGrantPay } from "@/features/payment/server/grant-pay";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 운영진이 소개권·매칭권(보유 수)·선호 조건 추가 개수를 직접 지급한다. 평생소개권은 한 계정에 한 번만 준다(이미 받은 회원은 건너뛴다). 회원 상세(1명)와 회원 목록(여러 명)이 같이 쓴다.
 * body: { memberIds: number[], kind: "plan" | "match" | "pick", reason: string, amount: number(1명당 받은 원), method: "bank" | "frip" | "munto"(어디서 받았는가. 금액 0 = 무료),
 *         planId?: number, quantity?: number }
 * 승인 완료·심사 대기가 아닌 회원은 건너뛴다. 선호 조건은 가진 개수가 최대 개수를 넘게 되는 회원을 건너뛴다.
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const body   = await readJsonBody(request);
  const ids    = Array.isArray(body?.memberIds) ? [...new Set<number>(body.memberIds.map(Number))] : [];
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (ids.length === 0 || ids.length > PURCHASE_LIMITS.MEMBERS_MAX || ids.some((id) => !Number.isInteger(id) || id < 1)) {
    return apiFail(`지급할 회원을 1~${PURCHASE_LIMITS.MEMBERS_MAX}명 골라 주세요.`);
  }

  if (reason === "" || reason.length > PURCHASE_LIMITS.REASON_MAX) {
    return apiFail(`지급 명목을 1~${PURCHASE_LIMITS.REASON_MAX}자로 입력해 주세요.`);
  }

  const pay = parseGrantPay({ amount: body?.amount, method: body?.method });
  if (pay === null) {
    return apiFail(`받은 금액(0~${PURCHASE_LIMITS.AMOUNT_MAX.toLocaleString("ko-KR")}원)과 결제수단을 확인해 주세요.`);
  }

  let input: PurchaseInput;

  if (body?.kind === PURCHASE_KIND.PLAN) {
    const planId = Number(body.planId);

    if (!Number.isInteger(planId) || planId < 1) {
      return apiFail("소개권을 골라 주세요.");
    }

    input = { kind: PURCHASE_KIND.PLAN, planId };
  } else if (body?.kind === PURCHASE_KIND.PICK) {
    const quantity = Number(body.quantity);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > PREF_PICK_LIMIT.MAX - PREF_PICK_LIMIT.DEFAULT) {
      return apiFail(`선호 조건은 1~${PREF_PICK_LIMIT.MAX - PREF_PICK_LIMIT.DEFAULT}개까지 추가할 수 있어요.`);
    }

    input = { kind: PURCHASE_KIND.PICK, quantity };
  } else if (body?.kind === PURCHASE_KIND.MATCH) {
    const quantity = Number(body.quantity);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > PURCHASE_LIMITS.QUANTITY_MAX) {
      return apiFail(`매칭권은 1~${PURCHASE_LIMITS.QUANTITY_MAX}장까지 지급할 수 있어요.`);
    }

    input = { kind: PURCHASE_KIND.MATCH, quantity };
  } else {
    return apiFail("소개권·매칭권·선호 조건 중 하나를 골라 주세요.");
  }

  const result = await grantToMembers(ids, input, reason, admin.adminId, pay);
  if (result === "no_plan") {
    return apiFail("소개권을 찾을 수 없어요.", 404);
  }

  if (result.granted === 0) {
    return apiFail(
      result.already > 0 ? "평생소개권을 이미 받은 회원이에요. 평생소개권은 한 계정에 한 번만 지급할 수 있어요."
        : result.capped > 0 ? `선호 조건은 최대 ${PREF_PICK_LIMIT.MAX}개까지 가질 수 있어요. 더 추가할 수 없는 회원이에요.`
        : "승인 완료·심사 대기 회원에게만 지급할 수 있어요.",
      409,
    );
  }

  await notifyGrantResult(result);

  const notes = [
    result.skipped > 0 ? ` 지급할 수 없는 상태의 ${result.skipped}명은 건너뛰었어요.` : "",
    result.already > 0 ? ` 평생소개권을 이미 받은 ${result.already}명은 건너뛰었어요.` : "",
    result.capped > 0 ? ` 선호 조건이 최대 ${PREF_PICK_LIMIT.MAX}개를 넘게 되는 ${result.capped}명은 건너뛰었어요.` : "",
  ].join("");

  return apiSuccess({ granted: result.granted, skipped: result.skipped, already: result.already }, `${result.granted}명에게 지급했어요.${notes}`);
}
