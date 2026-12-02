import { ADMIN_PAGE } from "@/domain/admin-pages";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { confirmOrder } from "@/server/repositories/payment";

/** 입금 확인. 이용권은 이때부터 소개 수가 늘고, 매칭권은 상대 프로필을 볼 수 있게 된다. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("주문을 찾을 수 없습니다.", 404);
  }

  return (await confirmOrder(id)) ? apiSuccess(null, "입금을 확인했어요.") : apiFail("이미 확인했거나 취소된 주문이에요.", 409);
}
