import { TICKET_STATUS, TICKET_STATUS_LABEL, type TicketStatus } from "@/features/payment/domain/payment";

const BADGE: Record<TicketStatus, string> = {
  [TICKET_STATUS.CONFIRMED]: "bg-green-lt",
  [TICKET_STATUS.REFUNDED]:  "bg-orange-lt",
};

/** 관리자 화면의 주문 상태 배지. 이름은 TICKET_STATUS_LABEL 한 곳에서만 정한다(status-label 규칙). */
export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`badge ${BADGE[status]}`}>{TICKET_STATUS_LABEL[status]}</span>;
}
