import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PAYMENT_LIMITS } from "@/features/payment/domain/payment";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { refundMatchOrder } from "@/features/payment/server/repository";
import { pushAfterResponse } from "@/features/push/server/push";
import { publishToMember } from "@/features/system/server/realtime";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 매칭권 환불 처리. body: { reason }. 결제 완료된 매칭권만 된다. 실제 송금은 운영진이 하고 여기에는 기록만 남긴다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = await parseIdParam(params);
  const body   = await readJsonBody(request);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (id === null) {
    return apiFail("주문을 찾을 수 없습니다.", 404);
  }
  if (reason === "" || reason.length > PAYMENT_LIMITS.REFUND_REASON_MAX) {
    return apiFail(`환불 사유를 1~${PAYMENT_LIMITS.REFUND_REASON_MAX}자로 적어 주세요.`);
  }

  const order = await refundMatchOrder(id, reason, admin.adminId);
  if (order === null) {
    return apiFail("결제 완료된 매칭권만 환불할 수 있어요. 이미 환불했을 수 있어요.", 409);
  }

  await publishToMember(order.memberId, MEMBER_EVENT.ORDER);
  pushAfterResponse(order.memberId, PUSH_KIND.REFUNDED);

  return apiSuccess(null, "환불 처리했어요.");
}
