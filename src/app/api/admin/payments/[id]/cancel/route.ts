import { ADMIN_PAGE } from "@/domain/admin-pages";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { cancelOrder } from "@/server/repositories/payment";

/** 주문 취소. 입금 확인이 끝난 주문은 취소하지 않는다. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("주문을 찾을 수 없습니다.", 404);
  }

  return (await cancelOrder(id)) ? apiSuccess(null, "주문을 취소했어요.") : apiFail("결제가 확인됐거나 이미 취소된 주문이에요.", 409);
}
