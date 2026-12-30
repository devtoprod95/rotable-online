import { MATCH_TICKET_HOLD_LABEL } from "@/features/payment/domain/match-ticket";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { INTRO_RESPONSE } from "@/features/payment/domain/payment";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { getMatchTicketHold, respondToChosen } from "@/features/introduction/server/repository";
import { applyHeldTickets } from "@/features/payment/server/repository";
import { notifyAppliedTickets } from "@/features/payment/server/grant-notify";
import { pushAfterResponse } from "@/features/push/server/push";
import { publishToMember } from "@/features/system/server/realtime";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 나를 선택한 분에게 답하기. id 는 상대가 나를 매칭 희망한 소개 행. body: { response: "ok" | "pass" }. 소개 수를 쓰지 않는다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const id       = await parseIdParam(params);
  const body     = await readJsonBody(request);
  const response = body?.response;

  if (id === null) {
    return apiFail("찾을 수 없어요.", 404);
  }

  if (response !== INTRO_RESPONSE.OK && response !== INTRO_RESPONSE.PASS) {
    return apiFail("매칭 희망 또는 패스로 답해 주세요.");
  }

  const hold = await getMatchTicketHold(member.id);
  if (hold !== null) {
    return apiFail(`${MATCH_TICKET_HOLD_LABEL[hold]} 상태예요. 서로 매칭 희망 탭에서 매칭권을 먼저 구매해 주세요.`, 409);
  }

  const result = await respondToChosen(id, member.id, response);
  if (!result.ok) {
    const messages = { not_found: "찾을 수 없어요.", answered: "이미 답한 분이에요.", withdrawn: "탈퇴한 회원이라 매칭 희망을 보낼 수 없어요." } as const;

    return apiFail(messages[result.reason], result.reason === "not_found" ? 404 : 409);
  }

  // 매칭 희망은 바로 서로 매칭 희망이 된다(상대가 이미 나를 매칭 희망했다). 상대 화면도 바로 바뀌어야 한다.
  if (response === INTRO_RESPONSE.OK) {
    // 서로 매칭 희망이 되었으니 두 분 모두 보유 매칭권이 있을 때 한 장씩 쓴다(없으면 아무 일도 없다).
    await notifyAppliedTickets((await Promise.all([applyHeldTickets(member.id), applyHeldTickets(result.partnerId)])).flat()); // 쓰였으면 매칭권 확인·연락처 공개를 알린다
    await publishToMember(result.partnerId, MEMBER_EVENT.MATCH);
    pushAfterResponse(result.partnerId, PUSH_KIND.MUTUAL); // 나는 화면에서 바로 안내받는다
  } else {
    pushAfterResponse(result.partnerId, PUSH_KIND.PASS);
  }

  return apiSuccess({ mutual: response === INTRO_RESPONSE.OK }, response === INTRO_RESPONSE.OK ? "서로 매칭 희망이 되었어요. 서로 매칭 희망 탭에서 매칭권을 구매해 주세요." : "패스했어요.");
}
