import "server-only";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { pushAfterResponse } from "@/features/push/server/push";
import { publishToMember } from "@/features/system/server/realtime";
import { isMatchPaid, type AppliedTicket, type PurchaseResult } from "@/features/payment/server/repository";

/**
 * 보유 매칭권이 쓰였을 때 알린다. 두 분 모두 매칭권이 확인됐으면 두 분 모두에게 "연락처 공개", 아니면 쓴 쪽에 "매칭권 확인".
 * 두 분의 화면은 실시간으로 다시 그린다. 요청 처리 중(Route Handler)에 부른다(푸시는 응답 뒤에 보낸다).
 */
export async function notifyAppliedTickets(applied: AppliedTicket[]): Promise<void> {
  const seen = new Set<string>();

  for (const { memberId, partnerId } of applied) {
    const key = [memberId, partnerId].sort().join("-");
    if (seen.has(key)) {
      continue; // 두 분 모두 한 번에 쓰였으면 한 번만 알린다
    }
    seen.add(key);

    if (await isMatchPaid(partnerId, memberId)) {
      pushAfterResponse(memberId, PUSH_KIND.CONTACT_OPEN);
      pushAfterResponse(partnerId, PUSH_KIND.CONTACT_OPEN);
    } else {
      pushAfterResponse(memberId, PUSH_KIND.MATCH_CONFIRMED);
    }

    await Promise.all([publishToMember(memberId, MEMBER_EVENT.ORDER), publishToMember(partnerId, MEMBER_EVENT.ORDER)]);
  }
}

/** 운영진 지급 결과를 알린다: 소개권을 받은 회원에게 "소개권 확인", 매칭권이 바로 쓰였으면 notifyAppliedTickets. */
export async function notifyGrantResult(result: PurchaseResult): Promise<void> {
  for (const id of result.planMembers) {
    pushAfterResponse(id, PUSH_KIND.PLAN_CONFIRMED);
    await publishToMember(id, MEMBER_EVENT.ORDER);
  }

  await notifyAppliedTickets(result.applied);
}
