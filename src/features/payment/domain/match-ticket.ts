import { NO_REPLY_DAYS } from "@/features/introduction/domain/introduction-rules";
import { ORDER_STATUS, REFUND_POLICY, type OrderStatus } from "@/features/payment/domain/payment";

/**
 * 매칭권 규칙. 단일 저장소.
 * - 서로 매칭 희망이 되면 두 분 모두 매칭권을 사야 연결된다(둘 다 결제가 확인되면 서로의 휴대폰 번호를 공개한다). 매칭권은 서로 매칭 희망 탭에서만 산다.
 * - 서로 매칭 희망인데 내 매칭권이 확인되지 않았으면(운영진이 지급하기 전) "매칭권 미구매"로 묶인다. 회원은 계좌이체·프립으로 구매하고, 운영진이 확인해 매칭권을 지급하면 풀린다.
 *   묶인 회원은 새 소개를 받지 못하고, 다른 회원의 소개 후보에서도 빠지며, 받은 소개·나를 선택한 분에 답할 수 없다. 빠져나가는 방법은 매칭권 구매뿐이다.
 * - 결제가 확인된(confirmed) 쪽은 상대가 사지 않았어도 묶이지 않는다.
 * - 매칭권 자동 반환: 나는 샀는데 상대가 사지 않은 채 연결이 끝나면(상대가 정지·탈퇴, 또는 서로 매칭 희망 뒤 MATCH_TICKET_DEADLINE_DAYS 일이 지남)
 *   내 매칭권은 쓰지 않은 것이므로 보유 매칭권으로 돌아온다. 저장하지 않고 계산한다(findReturnedMatchTickets). 이것은 환불이 아니라 쓴 매칭권을 되돌려주는 것이다. 돈 환불은 REFUND_POLICY(서비스 제공 전, 30일 이내)만 따른다.
 * - 상대가 탈퇴했으면 그 매칭으로는 묶지 않는다(매칭권을 살 수 없다).
 * - 서로 매칭 희망이 된 뒤(두 분 중 나중에 답한 시각) MATCH_TICKET_DEADLINE_DAYS 일 안에 매칭권이 지급되지 않으면 예약 작업이 회원을 정지한다. 상대가 정지되면 그 매칭으로는 묶지 않는다(탈퇴와 같다).
 * - 운영진이 지급한 보유 매칭권(payment_grants)이 있으면 서로 매칭 희망이 되는 순간 한 장을 써서 0원·결제 완료 주문을 만든다(applyHeldTickets). 그래서 묶이지 않는다.
 * 이 상태는 저장하지 않는다. 양쪽 소개 행의 response 와 매칭권 주문 상태로 계산한다(findMatchTicketHolds).
 */
export const MATCH_TICKET_HOLD = {
  UNPAID: "unpaid", // 매칭권 미구매(운영진이 아직 매칭권을 지급하지 않음)
} as const;

export type MatchTicketHold = (typeof MATCH_TICKET_HOLD)[keyof typeof MATCH_TICKET_HOLD];

export const MATCH_TICKET_HOLD_LABEL: Record<MatchTicketHold, string> = {
  [MATCH_TICKET_HOLD.UNPAID]: "매칭권 미구매",
};

/** 서로 매칭 희망이 된 뒤 매칭권을 결제해야 하는 기한(일). 지나면 정지한다(suspend-unpaid-match). */
export const MATCH_TICKET_DEADLINE_DAYS = NO_REPLY_DAYS; // 답하는 기한과 같은 기한을 쓴다(한 곳에서 바꾼다)

/** 서로 매칭 희망이 된 시각(두 분 중 나중에 답한 시각)으로 매칭권 결제 기한을 구한다. 정지·자동 반환·상대 남은 시간 표시가 모두 이 규칙이다(SQL 은 같은 식을 GREATEST(...) + 기한으로 쓴다). */
export const matchTicketDeadline = (mutualAt: Date): Date => new Date(mutualAt.getTime() + MATCH_TICKET_DEADLINE_DAYS * 86_400_000);

/** 기한 안에 매칭권을 결제하지 않아 정지할 때 남기는 사유(member_accounts.suspend_reason). */
export const SUSPEND_REASON_MATCH_UNPAID = `서로 매칭 희망이 된 뒤 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 구매하지 않아 이용이 정지되었어요.`;

/** 연락처가 공개된 서로 매칭 희망을 목록에 보여 주는 기간(일). 지나면 홈·매칭 탭에서 숨긴다(데이터는 그대로 둔다). */
export const MUTUAL_VISIBLE_DAYS = 3;

/** 서로 매칭 희망 탭의 보여 주는 기간 안내(기간의 원본은 MUTUAL_VISIBLE_DAYS). */
export const MUTUAL_VISIBLE_NOTICE = `연락처가 공개된 뒤 ${MUTUAL_VISIBLE_DAYS}일 동안 이 탭에서 볼 수 있어요.`;

/** 서로 매칭 희망 한 건을 목록에 보여 줄지. 연락처가 공개된 지(revealedAt) MUTUAL_VISIBLE_DAYS 일이 지나면 숨긴다. 홈·매칭 탭이 같이 쓴다. */
export function isMutualVisible(revealedAt: Date | null, now: Date = new Date()): boolean {
  return revealedAt === null || now < mutualVisibleUntil(revealedAt);
}

/** 연락처 공개(또는 매칭권 자동 반환) 시각 revealedAt 으로부터 이 화면에 보이는 마지막 시각. 목록 숨김과 "남은 시간" 표시가 같은 규칙을 쓴다. */
export const mutualVisibleUntil = (revealedAt: Date): Date => new Date(revealedAt.getTime() + MUTUAL_VISIBLE_DAYS * 86_400_000);

/** 매칭권을 돌려받은 이유. 주문 내역에 "매칭권 1회 돌려받음 · 이유"로 보인다. */
export type MatchTicketReturnReason = "unpaid" | "withdrawn" | "suspended";

export const MATCH_TICKET_RETURN_LABEL: Record<MatchTicketReturnReason, string> = {
  unpaid:    `상대가 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 구매하지 않음`,
  withdrawn: "상대가 탈퇴함",
  suspended: "상대 이용 정지",
};

/** 회원에게 보여 주는 자동 반환 안내(정책 문구의 원본). */
export const MATCH_TICKET_RETURN_NOTICE = `매칭권을 구매했는데 상대가 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 구매하지 않거나 정지·탈퇴해 연결되지 못하면, 매칭권은 자동으로 돌려드려요. 다음 매칭에 그대로 쓸 수 있어요.`;

/** 이 주문 상태면 "매칭권을 샀다"로 본다(환불은 산 뒤 돌려받은 것). */
export const PAID_MATCH_STATUSES: readonly OrderStatus[] = [ORDER_STATUS.CONFIRMED, ORDER_STATUS.REFUNDED];

/** 한 서로 매칭 희망에서 내 매칭권 상태 → 묶임. 샀으면 null. */
export function holdOf(myOrderStatus: OrderStatus | null): MatchTicketHold | null {
  return myOrderStatus !== null && PAID_MATCH_STATUSES.includes(myOrderStatus) ? null : MATCH_TICKET_HOLD.UNPAID;
}

/** 서로 매칭 희망 한 건의 진행 문구. 홈 카드와 매칭 탭이 같이 쓴다. */
export function mutualProgressText(myOrderStatus: OrderStatus | null, partnerPaid: boolean, ticketReturned = false): string {
  if (ticketReturned) {
    return "매칭권 돌려받음";
  }

  const hold = holdOf(myOrderStatus);
  if (hold !== null) {
    return MATCH_TICKET_HOLD_LABEL[hold];
  }

  if (myOrderStatus === ORDER_STATUS.REFUNDED) {
    return "매칭권 환불 완료";
  }

  return partnerPaid ? "연락처 공개됨" : "상대의 결제를 기다리는 중";
}

/** 매칭권 구매 화면(매칭 탭 구매 전 · 구매 안내)에 눈에 띄게 보여 주는 이용 제한·매칭권 반환·환불 안내. 순서: 기한 정지 → 반환 → 환불 규정(REFUND_POLICY) → 귀책 제한. */
export const MATCH_TICKET_POLICY = [
  `서로 매칭 희망이 된 뒤 ${MATCH_TICKET_DEADLINE_DAYS}일 안에 매칭권을 구매하지 않으면 이용이 정지돼요.`,
  MATCH_TICKET_RETURN_NOTICE,
  ...REFUND_POLICY,
  "귀책사유가 본인에게 있으면 이유를 불문하고 서비스 이용이 제한돼요.",
] as const;

/** 매칭 희망을 보내기 전에 꼭 보여 주는 안내. 받은 소개·나를 선택한 분이 같이 쓴다. */
export const MATCH_WISH_WARNING =
  "매칭 희망은 되돌릴 수 없어요. 상대도 매칭 희망을 보내 서로 매칭 희망이 되면, 매칭권을 구매하지 않을 경우 서비스를 이용할 수 없어요.";

/** 묶인 회원에게 보여 주는 안내. 홈·매칭 탭이 같이 쓴다. */
export const MATCH_HOLD_NOTICE: Record<MatchTicketHold, { title: string; body: string }> = {
  [MATCH_TICKET_HOLD.UNPAID]: {
    title: "서로 매칭 희망이 되었어요. 매칭권부터 구매해 주세요",
    body:  "매칭권을 구매해야 서비스를 계속 이용할 수 있어요. 계좌이체나 프립으로 구매하고 카카오톡으로 인증하면 운영진이 확인해 매칭권을 드려요. 확인되기 전까지는 새로운 소개를 받을 수 없고, 다른 소개에도 답할 수 없어요.",
  },
};
