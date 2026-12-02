/** 결제 주문과 소개 응답의 코드값·표시 이름. 단일 저장소. (DB 컬럼 comment 와 같은 값) */

/** 주문 종류 (payment_orders.kind) */
export const ORDER_KIND = {
  PLAN:  "plan",  // 이용권
  MATCH: "match", // 매칭권
  PICK:  "pick",  // 선호 조건 추가
} as const;

export type OrderKind = (typeof ORDER_KIND)[keyof typeof ORDER_KIND];

export const ORDER_KIND_LABEL: Record<OrderKind, string> = {
  [ORDER_KIND.PLAN]:  "이용권",
  [ORDER_KIND.MATCH]: "매칭권",
  [ORDER_KIND.PICK]:  "선호 조건 추가",
};

/** 주문 상태 (payment_orders.status) */
export const ORDER_STATUS = {
  WAITING:   "waiting",   // 입금 대기
  REPORTED:  "reported",  // 회원이 입금 완료를 누름(운영진 확인 대기)
  CONFIRMED: "confirmed", // 운영진이 입금 확인
  CANCELLED: "cancelled", // 취소
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  [ORDER_STATUS.WAITING]:   "입금 대기",
  [ORDER_STATUS.REPORTED]:  "입금 확인 중",
  [ORDER_STATUS.CONFIRMED]: "결제 완료",
  [ORDER_STATUS.CANCELLED]: "취소",
};

/** 소개에 대한 응답 (match_introductions.response) */
export const INTRO_RESPONSE = {
  NONE: "none", // 아직 답하지 않음
  OK:   "ok",
  PASS: "pass",
} as const;

export type IntroResponse = (typeof INTRO_RESPONSE)[keyof typeof INTRO_RESPONSE];

export const PAYMENT_LIMITS = {
  PRICE_MAX:        10_000_000,
  BANK_NAME_MAX:    30,
  BANK_ACCOUNT_MAX: 40,
  BANK_HOLDER_MAX:  30,
} as const;

/** 금액 표시. 예) 29,000원. 0 은 아직 정하지 않은 가격이다. */
export const formatPrice = (price: number): string => (price > 0 ? `${price.toLocaleString("ko-KR")}원` : "가격 준비 중");

/** 출생연도를 "30대 초반"처럼 대략적인 나이대로 바꾼다. 나를 선택한 분을 매칭권 구매 전에 알려 줄 때 쓴다. */
export function ageBand(birthYear: number, year: number): string {
  const age  = year - birthYear;
  const tens = Math.floor(age / 10) * 10;
  const unit = age % 10;

  return `${tens}대 ${unit <= 3 ? "초반" : unit <= 6 ? "중반" : "후반"}`;
}
