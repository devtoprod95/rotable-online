import { ADMIN_PAGE } from "@/domain/admin-pages";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { ORDER_KIND } from "@/domain/payment";
import { MEMBER_EVENT } from "@/domain/realtime";
import { confirmOrder } from "@/server/repositories/payment";
import { publishToMember } from "@/server/realtime";

/** 입금 확인. 이용권은 이때부터 소개 수가 늘고, 매칭권은 매칭권 미구매 묶임이 풀린다(둘 다 사면 서로의 휴대폰 번호가 공개된다). */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("주문을 찾을 수 없습니다.", 404);
  }

  const order = await confirmOrder(id);
  if (order === null) {
    return apiFail("이미 확인했거나 취소된 주문이에요.", 409);
  }

  // 회원 화면(홈·주문)과, 매칭권이면 상대의 서로 매칭 희망 카드(상대 결제 여부)도 바로 바뀌어야 한다.
  await publishToMember(order.memberId, MEMBER_EVENT.ORDER);
  if (order.kind === ORDER_KIND.MATCH && order.counterpartId !== null) {
    await publishToMember(order.counterpartId, MEMBER_EVENT.MATCH);
  }

  return apiSuccess(null, "입금을 확인했어요.");
}
