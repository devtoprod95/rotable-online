/** 결제 주문과 소개 응답의 코드값·표시 이름. 단일 저장소. (DB 컬럼 comment 와 같은 값) */

/** 주문 종류 (payment_orders.kind) */
export const ORDER_KIND = {
  PLAN:  "plan",  // 이용권(선호 조건 추가 개수 포함)
  MATCH: "match", // 매칭권
} as const;

export type OrderKind = (typeof ORDER_KIND)[keyof typeof ORDER_KIND];

export const ORDER_KIND_LABEL: Record<OrderKind, string> = {
  [ORDER_KIND.PLAN]:  "이용권",
  [ORDER_KIND.MATCH]: "매칭권",
};

/** 주문 상태 (payment_orders.status) */
export const ORDER_STATUS = {
  WAITING:   "waiting",   // 결제 대기(아직 입금 완료를 누르지 않음)
  REPORTED:  "reported",  // 결제 확인 중(회원이 입금 완료를 누름, 운영진 확인 대기)
  CONFIRMED: "confirmed", // 운영진이 입금 확인
  CANCELLED: "cancelled", // 취소
  REFUNDED:  "refunded",  // 환불 완료(매칭권. 사유는 payment_refunds)
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  [ORDER_STATUS.WAITING]:   "결제 대기",
  [ORDER_STATUS.REPORTED]:  "결제 확인 중",
  [ORDER_STATUS.CONFIRMED]: "결제 완료",
  [ORDER_STATUS.CANCELLED]: "취소",
  [ORDER_STATUS.REFUNDED]:  "환불 완료",
};

/** 소개에 대한 응답 (match_introductions.response) */
export const INTRO_RESPONSE = {
  NONE: "none", // 아직 답하지 않음
  OK:   "ok",
  PASS: "pass",
} as const;

export type IntroResponse = (typeof INTRO_RESPONSE)[keyof typeof INTRO_RESPONSE];

/** 소개 응답 이름. 회원 화면과 관리자 화면(소개 관리·소개 이력)이 같이 쓴다. ok 는 화면에서 "매칭 희망"이라고 부른다. */
export const INTRO_RESPONSE_LABEL: Record<IntroResponse, string> = {
  [INTRO_RESPONSE.NONE]: "답 대기",
  [INTRO_RESPONSE.OK]:   "매칭 희망",
  [INTRO_RESPONSE.PASS]: "패스",
};

/** 소개 행의 출처 (match_introductions.source) */
export const INTRO_SOURCE = {
  ADMIN: "admin", // 운영진이 소개함. 소개 수(이용권)에서 뺀다
  REPLY: "reply", // 나를 선택한 분에게 회원이 직접 답함. 소개 수에서 빼지 않는다
} as const;

/** 서로 매칭 희망(양쪽 행이 모두 ok)을 부르는 이름. 회원·관리자 화면이 같이 쓴다. */
export const MUTUAL_LABEL = "서로 매칭 희망";

/**
 * 운영진 직접 지급(payment_grants). 이용권은 선호 조건 개수까지 묶어 주고, 매칭권은 보유 수로 준다.
 * 명목은 아래 정해진 항목이나 직접 입력한 문구다(회원이 주문 화면에서 본다).
 */
export const GRANT_REASONS = ["이벤트 보상", "오류·불편 보상", "환불 대체", "신규 가입 혜택"] as const;

/** 오픈 기념 이벤트로 승인할 때 주는 첫 이용권의 명목. */
export const OPEN_EVENT_REASON = "오픈 기념 이벤트";

export const GRANT_LIMITS = {
  REASON_MAX:   100, // payment_grants.reason VARCHAR(100)
  QUANTITY_MAX: 50,  // 매칭권 한 번에 줄 수 있는 장수
  MEMBERS_MAX:  200, // 일괄 지급 한 번에 고를 수 있는 회원 수
} as const;

export const PAYMENT_LIMITS = {
  PRICE_MAX:         10_000_000,
  BANK_NAME_MAX:     30,
  BANK_ACCOUNT_MAX:  40,
  BANK_HOLDER_MAX:   30,
  REFUND_REASON_MAX: 500, // payment_refunds.reason VARCHAR(500)
} as const;

/** 금액 표시. 예) 29,000원. 0 은 아직 정하지 않은 가격이다. */
export const formatPrice = (price: number): string => (price > 0 ? `${price.toLocaleString("ko-KR")}원` : "가격 준비 중");

/** 주문 금액 표시. 운영진이 지급한 주문(grantReason 이 있음)은 0원이라 "무료 · 명목"으로 보여 준다. */
export const orderPriceLabel = (order: { amount: number; grantReason: string | null }): string =>
  order.grantReason === null ? formatPrice(order.amount) : `무료 · ${order.grantReason}`;

/** 출생연도를 "30대 초반"처럼 대략적인 나이대로 바꾼다. 나를 선택한 분을 매칭권 구매 전에 알려 줄 때 쓴다. */
export function ageBand(birthYear: number, year: number): string {
  const age  = year - birthYear;
  const tens = Math.floor(age / 10) * 10;
  const unit = age % 10;

  return `${tens}대 ${unit <= 3 ? "초반" : unit <= 6 ? "중반" : "후반"}`;
}

/**
 * 이용권을 지금 살 수 없는 이유. 살 수 있으면 null. 주문 API 와 이용권 화면이 같은 판정을 쓴다.
 * - 남은 소개 수가 있으면: 다 받은 뒤에 살 수 있다.
 * - 결제 확인 중인 이용권 주문이 있으면: 확인이 끝날 때까지 기다린다. (결제 대기 주문은 새 주문으로 대체되므로 막지 않는다)
 */
export function planPurchaseBlock(remaining: number, openPlanStatus: OrderStatus | null): string | null {
  if (remaining > 0) {
    return `남은 소개 ${remaining}명을 모두 받은 뒤에 이용권을 다시 구매할 수 있어요.`;
  }

  return openPlanStatus === ORDER_STATUS.REPORTED ? "운영진이 결제를 확인하고 있어요. 확인이 끝난 뒤에 다시 구매할 수 있어요." : null;
}
