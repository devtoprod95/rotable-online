import { MEMBER_STATUS } from "@/domain/member-options";
import { ORDER_KIND } from "@/domain/payment";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { getMatchTicketHold } from "@/server/repositories/introduction";
import { placeMatchOrder, placePlanOrder } from "@/server/services/payment";

/**
 * 주문 만들기(승인된 회원). body: { kind: "plan", planId, extraPicks } | { kind: "match", introductionId }
 * extraPicks: 이용권과 함께 사는 선호 조건 추가 개수(0 이상, 없으면 0).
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
      // 매칭권 미구매로 묶였으면 소개를 받을 수 없으니 이용권도 팔지 않는다. 매칭권부터 산다.
      if ((await getMatchTicketHold(member.id)) !== null) {
        return apiFail("서로 매칭 희망이 된 분이 있어요. 매칭권을 먼저 구매해 주세요.", 409);
      }
      result = await placePlanOrder(member.id, body.planId, body.extraPicks ?? 0);
    } else if (body?.kind === ORDER_KIND.MATCH && Number.isInteger(body.introductionId)) {
      result = await placeMatchOrder(member.id, body.introductionId);
    } else {
      return apiFail("잘못된 요청입니다.");
    }

    return result.ok ? apiSuccess({ orderId: result.orderId, replaced: result.replaced ?? 0 }, "주문을 만들었어요.") : apiFail(result.message, result.status);
  } catch (error) {
    console.error("주문 만들기 실패", error);

    return apiFail("주문을 만들지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
