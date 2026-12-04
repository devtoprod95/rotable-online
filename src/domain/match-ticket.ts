import { ORDER_STATUS, type OrderStatus } from "@/domain/payment";

/**
 * 매칭권 규칙. 단일 저장소.
 * - 서로 매칭 희망이 되면 두 분 모두 매칭권을 사야 연결된다(둘 다 결제가 확인되면 서로의 휴대폰 번호를 공개한다). 매칭권은 서로 매칭 희망 탭에서만 산다.
 * - 서로 매칭 희망인데 내 매칭권 결제가 확인되지 않았으면 "매칭권 미구매"(입금 완료를 눌렀으면 "매칭권 확인 중")로 묶인다.
 *   묶인 회원은 새 소개를 받지 못하고, 다른 회원의 소개 후보에서도 빠지며, 받은 소개·나를 선택한 분에 답할 수 없다. 빠져나가는 방법은 매칭권 구매뿐이다.
 * - 결제가 확인된(confirmed) 쪽은 상대가 사지 않았어도 묶이지 않는다. 상대의 귀책으로 연결되지 못하면 운영진이 환불(refunded)한다. 환불받은 쪽도 묶이지 않는다.
 * - 상대가 탈퇴했으면 그 매칭으로는 묶지 않는다(매칭권을 살 수 없다).
 * - 서로 매칭 희망이 된 뒤(두 분 중 나중에 답한 시각) MATCH_TICKET_DEADLINE_DAYS 일 안에 결제하지 않으면(주문 없음·입금 대기) 예약 작업이 회원을 정지한다.
 *   입금 완료를 누르고 확인을 기다리는 회원(확인 중)은 정지하지 않는다. 상대가 정지되면 그 매칭으로는 묶지 않는다(탈퇴와 같다).
 * - 운영진이 지급한 보유 매칭권(payment_grants)이 있으면 서로 매칭 희망이 되는 순간 한 장을 써서 0원·결제 완료 주문을 만든다(applyHeldTickets). 그래서 묶이지 않는다.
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

/** 서로 매칭 희망이 된 뒤 매칭권을 결제해야 하는 기한(일). 지나면 정지한다(suspend-unpaid-match). */
export const MATCH_TICKET_DEADLINE_DAYS = 7;

/** 기한 안에 매칭권을 결제하지 않아 정지할 때 남기는 사유(member_accounts.suspend_reason). */
export const SUSPEND_REASON_MATCH_UNPAID = `서로 매칭 희망이 된 뒤 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 구매하지 않아 이용이 정지되었어요.`;

/** 연락처가 공개된 서로 매칭 희망을 목록에 보여 주는 기간(일). 지나면 홈·매칭 탭에서 숨긴다(데이터는 그대로 둔다). */
export const MUTUAL_VISIBLE_DAYS = 3;

/** 서로 매칭 희망 한 건을 목록에 보여 줄지. 연락처가 공개된 지(revealedAt) MUTUAL_VISIBLE_DAYS 일이 지나면 숨긴다. 홈·매칭 탭이 같이 쓴다. */
export function isMutualVisible(revealedAt: Date | null, now: Date = new Date()): boolean {
  return revealedAt === null || now.getTime() - revealedAt.getTime() < MUTUAL_VISIBLE_DAYS * 86_400_000;
}

/** 매칭권 결제 기한 안내 문구(예: 12월 10일 16시). */
export function matchTicketDeadlineText(deadline: Date): string {
  return `${deadline.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric" })}까지 매칭권을 구매하지 않으면 이용이 정지돼요.`;
}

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

  return partnerPaid ? "연락처 공개됨" : "상대의 결제를 기다리는 중";
}

/** 매칭권 구매 화면(매칭 탭 구매 전 · 입금 안내)에 눈에 띄게 보여 주는 환불·이용 제한 안내. */
export const MATCH_TICKET_POLICY = [
  `서로 매칭 희망이 된 뒤 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 구매하지 않으면 이용이 정지돼요.`,
  "매칭권 구매 후 상대가 답장을 하지 않거나 상식에 어긋나는 상황이 생기면, 구매 후 1일 이내에 환불을 요청할 수 있어요.",
  "그 외의 사유로는 환불되지 않아요.",
  "귀책사유가 본인에게 있으면 이유를 불문하고 서비스 이용이 제한돼요.",
] as const;

/** 매칭 희망을 보내기 전에 꼭 보여 주는 안내. 받은 소개·나를 선택한 분이 같이 쓴다. */
export const MATCH_WISH_WARNING =
  "매칭 희망은 되돌릴 수 없어요. 상대도 매칭 희망을 보내 서로 매칭 희망이 되면, 매칭권을 구매하지 않을 경우 서비스를 이용할 수 없어요.";

/** 묶인 회원에게 보여 주는 안내. 홈·매칭 탭이 같이 쓴다. */
export const MATCH_HOLD_NOTICE: Record<MatchTicketHold, { title: string; body: string }> = {
  [MATCH_TICKET_HOLD.UNPAID]: {
    title: "서로 매칭 희망이 되었어요. 매칭권부터 구매해 주세요",
    body:  "매칭권을 구매해야 서비스를 계속 이용할 수 있어요. 구매하기 전까지는 새로운 소개를 받을 수 없고, 다른 소개에도 답할 수 없어요.",
  },
  [MATCH_TICKET_HOLD.CHECKING]: {
    title: "매칭권 결제를 확인하고 있어요",
    body:  "운영진이 입금을 확인하면 서비스를 다시 이용할 수 있어요. 확인될 때까지는 새로운 소개를 받을 수 없고, 다른 소개에도 답할 수 없어요.",
  },
};
