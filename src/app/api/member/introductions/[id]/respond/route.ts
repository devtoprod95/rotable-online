import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { INTRO_RESPONSE } from "@/features/payment/domain/payment";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { MATCH_TICKET_HOLD_LABEL } from "@/features/payment/domain/match-ticket";
import { getMatchTicketHold, isMutualWith, respondToIntroduction } from "@/features/introduction/server/repository";
import { applyHeldTickets } from "@/features/payment/server/repository";
import { notifyAppliedTickets } from "@/features/payment/server/grant-notify";
import { pushAfterResponse } from "@/features/push/server/push";
import { publishToMember } from "@/features/system/server/realtime";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 새로 도착한 소개에 답하기. body: { response: "ok"(매칭 희망) | "pass" }. 이미 답한 소개는 바꿀 수 없다. 매칭권 미구매로 묶였으면 답할 수 없다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const id       = await parseIdParam(params);
  const body     = await readJsonBody(request);
  const response = body?.response;

  if (id === null) {
    return apiFail("소개를 찾을 수 없어요.", 404);
  }

  if (response !== INTRO_RESPONSE.OK && response !== INTRO_RESPONSE.PASS) {
    return apiFail("매칭 희망 또는 패스로 답해 주세요.");
  }

  const hold = await getMatchTicketHold(member.id);
  if (hold !== null) {
    return apiFail(`${MATCH_TICKET_HOLD_LABEL[hold]} 상태예요. 서로 매칭 희망 탭에서 매칭권을 먼저 구매해 주세요.`, 409);
  }

  const targetId = await respondToIntroduction(id, member.id, response);
  if (targetId === null) {
    return apiFail("이미 답했거나 없는 소개예요.", 409);
  }

  // 매칭 희망은 상대의 "나를 선택한 분"·"서로 매칭 희망"에 바로 반영돼야 한다.
  // 목록을 연 뒤 상대가 먼저 나를 선택했다면(받은 소개에는 그런 분이 나오지 않지만 그 사이에 바뀔 수 있다) 바로 서로 매칭 희망이 된다.
  const chosen = await isMutualWith(member.id, targetId);
  const mutual = response === INTRO_RESPONSE.OK && chosen;
  if (response === INTRO_RESPONSE.OK) {
    // 서로 매칭 희망이 되었다면 두 분 모두 보유 매칭권이 있을 때 한 장씩 쓴다(없으면 아무 일도 없다).
    await notifyAppliedTickets((await Promise.all([applyHeldTickets(member.id), applyHeldTickets(targetId)])).flat()); // 쓰였으면 매칭권 확인·연락처 공개를 알린다
    await publishToMember(targetId, MEMBER_EVENT.MATCH);
    pushAfterResponse(targetId, mutual ? PUSH_KIND.MUTUAL : PUSH_KIND.CHOSEN_ME); // 상대의 "서로 매칭 희망" 또는 "나를 선택한 분"에 생긴다
  } else if (chosen) {
    // 나에게 매칭 희망을 보낸 경우에만 결과를 알린다.
    pushAfterResponse(targetId, PUSH_KIND.PASS);
  }

  return apiSuccess({ mutual }, mutual ? "서로 매칭 희망이 되었어요. 서로 매칭 희망 탭에서 매칭권을 구매해 주세요." : response === INTRO_RESPONSE.OK ? "매칭 희망을 보냈어요." : "패스했어요.");
}
