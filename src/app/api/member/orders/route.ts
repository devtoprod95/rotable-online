import { MEMBER_STATUS } from "@/domain/member-options";
import { ORDER_KIND } from "@/domain/payment";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { placeMatchOrder, placePickOrder, placePlanOrder } from "@/server/services/payment";

/**
 * 주문 만들기(승인된 회원). body: { kind: "plan", planId } | { kind: "match", introductionId } | { kind: "pick", count }
 * 만들어진 주문(입금 대기)의 id 를 돌려주고, 화면은 /tickets/[orderId] 의 입금 안내로 보낸다.
 */
export async function POST(request: Request) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const body = await request.json().catch(() => null);

  try {
    let result;
    if (body?.kind === ORDER_KIND.PLAN && Number.isInteger(body.planId)) {
      result = await placePlanOrder(member.id, body.planId);
    } else if (body?.kind === ORDER_KIND.MATCH && Number.isInteger(body.introductionId)) {
      result = await placeMatchOrder(member.id, body.introductionId);
    } else if (body?.kind === ORDER_KIND.PICK && Number.isInteger(body.count)) {
      result = await placePickOrder(member.id, body.count);
    } else {
      return apiFail("잘못된 요청입니다.");
    }

    return result.ok ? apiSuccess({ orderId: result.orderId }, "주문을 만들었어요.") : apiFail(result.message, result.status);
  } catch (error) {
    console.error("주문 만들기 실패", error);

    return apiFail("주문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
