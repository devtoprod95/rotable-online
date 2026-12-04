import { MATCH_TICKET_HOLD_LABEL, type MatchTicketHold } from "@/features/payment/domain/match-ticket";

/** 매칭권 미구매(빨강) 배지. 이 회원은 소개받을 수도, 소개될 수도 없다(src/features/payment/domain/match-ticket.ts). */
export function MatchTicketHoldBadge({ hold }: { hold: MatchTicketHold | null }) {
  return hold === null ? null : (
    <span className={"badge bg-red-lt"} title="매칭권이 지급될 때까지 소개받거나 소개될 수 없어요">
      {MATCH_TICKET_HOLD_LABEL[hold]}
    </span>
  );
}
