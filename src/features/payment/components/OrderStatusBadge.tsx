import { ORDER_STATUS, ORDER_STATUS_LABEL, type OrderStatus } from "@/features/payment/domain/payment";

const BADGE: Record<OrderStatus, string> = {
  [ORDER_STATUS.CONFIRMED]: "bg-green-lt",
  [ORDER_STATUS.REFUNDED]:  "bg-orange-lt",
};

/** 관리자 화면의 주문 상태 배지. 이름은 ORDER_STATUS_LABEL 한 곳에서만 정한다(status-label 규칙). */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`badge ${BADGE[status]}`}>{ORDER_STATUS_LABEL[status]}</span>;
}
