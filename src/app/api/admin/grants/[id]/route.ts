import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { parseGrantPay } from "@/features/payment/server/grant-pay";
import { updateGrantPay } from "@/features/payment/server/repository";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 지급의 받은 금액·결제수단을 고친다(매출 화면·회원 상세 지급 내역의 [수정]). 결제 관리 권한이 필요하다.
 * body: { amount: number(원), method: "bank" | "frip" | "munto" }. 금액 0 은 무료 지급이다.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("지급 내역을 찾을 수 없어요.", 404);
  }

  const body = await readJsonBody(request);
  const pay  = parseGrantPay({ amount: body?.amount, method: body?.method });
  if (pay === null) {
    return apiFail("받은 금액과 결제수단을 확인해 주세요.");
  }

  const result = await updateGrantPay(id, pay);
  if (result === "not_found") {
    return apiFail("결제 내역을 찾을 수 없어요.", 404);
  }
  if (typeof result === "object") {
    return apiFail(`이 결제에서 이미 ${result.refunded.toLocaleString("ko-KR")}원을 돌려줬어요. 받은 금액은 그보다 적게 고칠 수 없어요.`, 409);
  }

  return apiSuccess(null, "고쳤어요.");
}
