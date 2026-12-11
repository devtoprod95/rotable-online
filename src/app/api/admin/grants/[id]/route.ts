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

  return (await updateGrantPay(id, pay)) ? apiSuccess(null, "고쳤어요.") : apiFail("지급 내역을 찾을 수 없어요.", 404);
}
