import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PURCHASE_LIMITS, PAYMENT_LIMITS } from "@/features/payment/domain/payment";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { refundMatchOrder, refundPlanOrder } from "@/features/payment/server/repository";
import { pushAfterResponse } from "@/features/push/server/push";
import { publishToMember } from "@/features/system/server/realtime";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 매칭권 환불 · 소개권 반환 처리. body: { reason, amount(실제로 돌려준 원. 돌려준 돈이 없으면 0) }. 결제 완료된 매칭권·소개권만 된다.
 * 실제 송금은 운영진이 하고 여기에는 기록만 남긴다. amount 는 매출의 환불 합계가 되고, 같은 결제에서 받은 금액을 넘을 수 없다.
 * 소개권을 반환하면 그 소개권의 소개 수가 빠진다(이미 받은 소개는 그대로).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = await parseIdParam(params);
  const body   = await readJsonBody(request);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const amount = body?.amount;

  if (id === null) {
    return apiFail("주문을 찾을 수 없습니다.", 404);
  }
  if (reason === "" || reason.length > PAYMENT_LIMITS.REFUND_REASON_MAX) {
    return apiFail(`환불 사유를 1~${PAYMENT_LIMITS.REFUND_REASON_MAX}자로 적어 주세요.`);
  }
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0 || amount > PURCHASE_LIMITS.AMOUNT_MAX) {
    return apiFail("돌려준 금액을 0원 이상 숫자로 적어 주세요. 돌려준 돈이 없으면 0원이에요.");
  }

  const match = await refundMatchOrder(id, reason, amount, admin.adminId);
  const plan  = match === null ? await refundPlanOrder(id, reason, amount, admin.adminId) : null;
  const order = match ?? plan;
  if (order === null) {
    return apiFail("결제 완료된 매칭권·소개권만 처리할 수 있어요. 이미 처리했을 수 있어요.", 409);
  }
  if ("over" in order) {
    return apiFail(`돌려준 금액이 받은 금액보다 많아요. 이 결제에서 더 돌려줄 수 있는 금액은 ${order.over.toLocaleString("ko-KR")}원이에요.`, 409);
  }

  await publishToMember(order.memberId, MEMBER_EVENT.ORDER);
  if (match !== null) {
    pushAfterResponse(order.memberId, PUSH_KIND.REFUNDED); // 매칭권 환불 알림. 소개권 반환은 운영진이 회원과 직접 이야기한 뒤 하므로 알림을 보내지 않는다
  }

  return apiSuccess(null, match !== null ? "환불 처리했어요." : "소개권을 반환 처리했어요. 이 소개권의 소개 수가 빠졌어요.");
}
