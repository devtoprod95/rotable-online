import { ORDER_STATUS, type OrderStatus } from "@/domain/payment";

/**
 * 매칭권 규칙. 단일 저장소.
 * - 서로 매칭 희망이 되면 두 분 모두 매칭권을 사야 연결된다(카카오톡 방). 매칭권은 서로 매칭 희망 탭에서만 산다.
 * - 서로 매칭 희망인데 내 매칭권 결제가 확인되지 않았으면 "매칭권 미구매"(입금 완료를 눌렀으면 "매칭권 확인 중")로 묶인다.
 *   묶인 회원은 새 소개를 받지 못하고, 다른 회원의 소개 후보에서도 빠지며, 받은 소개·나를 선택한 분에 답할 수 없다. 빠져나가는 방법은 매칭권 구매뿐이다.
 * - 결제가 확인된(confirmed) 쪽은 상대가 사지 않았어도 묶이지 않는다. 상대의 귀책으로 연결되지 못하면 운영진이 환불(refunded)한다. 환불받은 쪽도 묶이지 않는다.
 * - 상대가 탈퇴했으면 그 매칭으로는 묶지 않는다(매칭권을 살 수 없다).
 * 이 상태는 저장하지 않는다. 양쪽 소개 행의 response 와 매칭권 주문 상태로 계산한다(findMatchTicketHolds).
 */
export const MATCH_TICKET_HOLD = {
  UNPAID:   "unpaid",   // 매칭권 미구매(주문 없음·입금 대기)
  CHECKING: "checking", // 매칭권 확인 중(입금 완료를 누름, 운영진 확인 대기)
} as const;

export type MatchTicketHold = (typeof MATCH_TICKET_HOLD)[keyof typeof MATCH_TICKET_HOLD];

export const MATCH_TICKET_HOLD_LABEL: Record<MatchTicketHold, string> = {
  [MATCH_TICKET_HOLD.UNPAID]:   "매칭권 미구매",
  [MATCH_TICKET_HOLD.CHECKING]: "매칭권 확인 중",
};

/** 이 주문 상태면 "매칭권을 샀다"로 본다(환불은 산 뒤 돌려받은 것). */
export const PAID_MATCH_STATUSES: readonly OrderStatus[] = [ORDER_STATUS.CONFIRMED, ORDER_STATUS.REFUNDED];

/** 한 서로 매칭 희망에서 내 매칭권 상태 → 묶임. 샀으면 null. */
export function holdOf(myOrderStatus: OrderStatus | null): MatchTicketHold | null {
  if (myOrderStatus !== null && PAID_MATCH_STATUSES.includes(myOrderStatus)) {
    return null;
  }

  return myOrderStatus === ORDER_STATUS.REPORTED ? MATCH_TICKET_HOLD.CHECKING : MATCH_TICKET_HOLD.UNPAID;
}

/** 서로 매칭 희망 한 건의 진행 문구. 홈 카드와 매칭 탭이 같이 쓴다. */
export function mutualProgressText(myOrderStatus: OrderStatus | null, partnerPaid: boolean): string {
  const hold = holdOf(myOrderStatus);
  if (hold !== null) {
    return MATCH_TICKET_HOLD_LABEL[hold];
  }

  if (myOrderStatus === ORDER_STATUS.REFUNDED) {
    return "매칭권 환불 완료";
  }

  return partnerPaid ? "연결 준비 중" : "상대의 결제를 기다리는 중";
}

/** 매칭 희망을 보내기 전에 꼭 보여 주는 안내. 받은 소개·나를 선택한 분이 같이 쓴다. */
export const MATCH_WISH_WARNING =
  "매칭 희망은 되돌릴 수 없어요. 상대도 매칭 희망을 보내 서로 매칭 희망이 되면, 매칭권을 구매해야만 서비스를 계속 이용할 수 있어요. 매칭권을 구매하기 전까지는 새 소개를 받을 수 없고, 다른 소개에도 답할 수 없어요.";

/** 묶인 회원에게 보여 주는 안내. 홈·매칭 탭이 같이 쓴다. */
export const MATCH_HOLD_NOTICE: Record<MatchTicketHold, { title: string; body: string }> = {
  [MATCH_TICKET_HOLD.UNPAID]: {
    title: "서로 매칭 희망이 되었어요. 매칭권부터 구매해 주세요",
    body:  "매칭권을 구매해야 서비스를 계속 이용할 수 있어요. 구매하기 전까지는 새 소개를 받을 수 없고, 다른 소개에도 답할 수 없어요.",
  },
  [MATCH_TICKET_HOLD.CHECKING]: {
    title: "매칭권 결제를 확인하고 있어요",
    body:  "운영진이 입금을 확인하면 서비스를 다시 이용할 수 있어요. 확인될 때까지는 새 소개를 받을 수 없고, 다른 소개에도 답할 수 없어요.",
  },
};
