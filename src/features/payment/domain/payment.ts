/** 결제 주문과 소개 응답의 코드값·표시 이름. 단일 저장소. (DB 컬럼 comment 와 같은 값) */
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";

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

/**
 * 주문 상태 (payment_orders.status). 주문은 운영진이 지급(payment_grants)하거나 보유 매칭권을 쓸 때만 생기므로 처음부터 결제 완료다.
 * 회원이 따로 주문을 만들지 않는다(계좌이체·프립은 안내만 하고, 운영진이 확인해 지급한다).
 */
export const ORDER_STATUS = {
  CONFIRMED: "confirmed", // 결제 완료(지급됨)
  REFUNDED:  "refunded",  // 환불 완료(매칭권. 사유는 payment_refunds)
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  [ORDER_STATUS.CONFIRMED]: "결제 완료",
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

/** 소개 반환 사유 (match_introductions.returned_reason). 반환된 소개는 소개 수 차감에서 빠지고(1 반환) 주문 내역에 기록으로 보인다. */
export const INTRO_RETURN = {
  NO_REPLY:  "no_reply",  // 매칭 희망을 보냈는데 상대가 2일 동안 답하지 않음
  WITHDRAWN: "withdrawn", // 상대가 탈퇴함
  SUSPENDED: "suspended", // 상대가 이용 정지됨
} as const;

export type IntroReturn = (typeof INTRO_RETURN)[keyof typeof INTRO_RETURN];

export const INTRO_RETURN_LABEL: Record<IntroReturn, string> = {
  [INTRO_RETURN.NO_REPLY]:  "상대가 답하지 않음",
  [INTRO_RETURN.WITHDRAWN]: "상대가 탈퇴함",
  [INTRO_RETURN.SUSPENDED]: "상대 이용 정지",
};

/** 서로 매칭 희망(양쪽 행이 모두 ok)을 부르는 이름. 회원·관리자 화면이 같이 쓴다. */
export const MUTUAL_LABEL = "서로 매칭 희망";

/**
 * 이용권·매칭권 구매 취소·환불 규정. 단일 저장소: 문의 FAQ·랜딩 FAQ·구매 전 확인사항·이용약관 동의·상세페이지가 이 문장을 그대로 쓴다.
 * 매칭권은 "환불"이 아니라, 상대가 사지 않아 연결되지 못하면 쓴 매칭권을 되돌려준다(MATCH_TICKET_RETURN_NOTICE, match-ticket.ts).
 */
export const REFUND_POLICY = [
  "이용권 및 매칭권 환불은 구매일로부터 30일 이내이며 서비스 제공 전인 경우 환불이 가능합니다.",
  "환불을 원하실 경우에는 문의해 주셔야 하며, 임의로 취소할 경우 수수료가 발생할 수 있습니다.",
  "운영진이 직접 취소를 진행한 경우에만 100% 환불이 가능하며, 서비스가 제공된 이후에는 환불이 불가하오니 이용 전 꼭 확인해 주시기 바랍니다.",
] as const;

export const REFUND_POLICY_TEXT = REFUND_POLICY.join(" ");

/** 구매 방법별 지급 명목. 회원이 계좌이체·프립으로 구매해 운영진이 확인한 뒤 지급할 때 쓴다. 주문 화면에는 "무료 ·" 없이 이 이름만 보여 준다. */
export const BANK_REASON = "계좌이체 구매";
export const FRIP_REASON = "프립 구매";

const OPEN_EVENT_PACKAGE = `소개 8회 + 중요 조건 ${PREF_PICK_LIMIT.DEFAULT}개 선택 + 매칭권 1회`;
const OPEN_EVENT_PRICE   = 10_000; // 오픈 기념 이벤트 참가비(원). 프립·문토에 올리는 가격이고, 상세페이지·랜딩·멘트가 이 값을 같이 쓴다
const OPEN_EVENT_LABEL   = `${OPEN_EVENT_PRICE / 10_000}만원`;

/**
 * 오픈 기념 이벤트. 기간은 정하지 않고 "오픈 기간"으로만 알린다. 자동 지급은 없고, 운영진이 승인할 때(또는 회원 상세에서)
 * 이 명목으로 첫 이용권(Basic)과 매칭권 1장을 직접 지급한다. 랜딩·홈 안내·관리자 운영 정책 안내가 이 문구를 같이 쓴다.
 * 참가비(price)는 플랫폼에서 받는 값이다. 지급은 서비스 안에서 운영진이 넣으므로 주문 금액과는 별개다.
 */
export const OPEN_EVENT = {
  reason: "오픈 기념 이벤트", // 지급 명목(payment_grants.reason). 예전 지급 기록(032 마이그레이션)과 같은 문구
  period: "오픈 기간 한정",
  package: OPEN_EVENT_PACKAGE,                  // 이벤트 구성(가격 표현 없음)
  price:   OPEN_EVENT_PRICE,                    // 참가비(원)
  label:   OPEN_EVENT_LABEL,                    // 참가비 표기("1만원")
  offer:   `${OPEN_EVENT_PACKAGE} 한 번에 ${OPEN_EVENT_LABEL}`,
} as const;

/**
 * 운영진 직접 지급(payment_grants). 이용권은 선호 조건 개수까지 묶어 주고, 매칭권은 보유 수로 준다.
 * 명목은 아래 정해진 항목이나 직접 입력한 문구다(회원이 주문 화면에서 본다).
 */
export const GRANT_REASONS = [BANK_REASON, FRIP_REASON, OPEN_EVENT.reason, "이벤트 보상", "오류·불편 보상", "환불 대체", "신규 가입 혜택"] as const;

export const GRANT_LIMITS = {
  REASON_MAX:   100, // payment_grants.reason VARCHAR(100)
  QUANTITY_MAX: 50,  // 매칭권 한 번에 줄 수 있는 장수
  MEMBERS_MAX:  200, // 일괄 지급 한 번에 고를 수 있는 회원 수
} as const;

export const PAYMENT_LIMITS = {
  PRICE_MAX:         10_000_000,
  FRIP_URL_MAX:      300, // payment_settings.frip_url VARCHAR(300)
  BANK_NAME_MAX:     30,
  BANK_ACCOUNT_MAX:  40,
  BANK_HOLDER_MAX:   30,
  REFUND_REASON_MAX: 500, // payment_refunds.reason VARCHAR(500)
} as const;

/** 금액 표시. 예) 29,000원. 0 은 아직 정하지 않은 가격이다. */
export const formatPrice = (price: number): string => (price > 0 ? `${price.toLocaleString("ko-KR")}원` : "가격 준비 중");

/** 주문 금액 표시. 운영진이 지급한 주문(grantReason 이 있음)은 0원이라 "무료 · 명목"으로 보여 준다. */
export const orderPriceLabel = (order: { amount: number; grantReason: string | null }): string =>
  order.grantReason === null ? formatPrice(order.amount) : grantPriceLabel(order.grantReason);

/** 지급의 금액 칸 표시. 구매 확인 지급(계좌이체·프립)은 이름만, 그 밖의 지급은 "무료 · 명목". */
export const grantPriceLabel = (reason: string): string => (reason === FRIP_REASON || reason === BANK_REASON ? reason : `무료 · ${reason}`);

/** 출생연도를 "30대 초반"처럼 대략적인 나이대로 바꾼다. 나를 선택한 분을 매칭권 구매 전에 알려 줄 때 쓴다. */
export function ageBand(birthYear: number, year: number): string {
  const age  = year - birthYear;
  const tens = Math.floor(age / 10) * 10;
  const unit = age % 10;

  return `${tens}대 ${unit <= 3 ? "초반" : unit <= 6 ? "중반" : "후반"}`;
}
