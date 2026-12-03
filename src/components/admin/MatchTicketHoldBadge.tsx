import { MATCH_TICKET_HOLD, MATCH_TICKET_HOLD_LABEL, type MatchTicketHold } from "@/domain/match-ticket";

/** 매칭권 미구매(빨강)·매칭권 확인 중(파랑) 배지. 이 회원은 소개받을 수도, 소개될 수도 없다(src/domain/match-ticket.ts). */
export function MatchTicketHoldBadge({ hold }: { hold: MatchTicketHold | null }) {
  return hold === null ? null : (
    <span className={"badge " + (hold === MATCH_TICKET_HOLD.UNPAID ? "bg-red-lt" : "bg-blue-lt")} title="매칭권 결제가 확인될 때까지 소개받거나 소개될 수 없어요">
      {MATCH_TICKET_HOLD_LABEL[hold]}
    </span>
  );
}
