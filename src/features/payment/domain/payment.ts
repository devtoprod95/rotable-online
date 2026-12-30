/** 결제(payment_purchases)·이용권(payment_tickets)과 소개 응답의 코드값·표시 이름. 단일 저장소. (DB 컬럼 comment 와 같은 값) */
import { PREF_PICK_LIMIT, koreanAge } from "@/features/member/domain/member-options";

/** 이용권 종류 (payment_tickets.kind). 이용권 한 장 = 소개권 1장 또는 매칭 하나에 쓴 매칭권 1장 */
export const TICKET_KIND = {
  PLAN:  "plan",  // 소개권
  MATCH: "match", // 매칭권
} as const;

export type TicketKind = (typeof TICKET_KIND)[keyof typeof TICKET_KIND];

export const TICKET_KIND_LABEL: Record<TicketKind, string> = {
  [TICKET_KIND.PLAN]:  "소개권",
  [TICKET_KIND.MATCH]: "매칭권",
};

/**
 * 이용권 상태 (payment_tickets.status). 이용권은 운영진이 결제를 넣거나(payment_purchases) 보유 매칭권을 쓸 때만 생기므로 처음부터 결제 완료다.
 * 회원이 따로 주문을 만들지 않는다(계좌이체·프립은 안내만 하고, 운영진이 확인해 결제를 넣는다).
 */
export const TICKET_STATUS = {
  CONFIRMED: "confirmed", // 결제 완료(쓸 수 있음)
  REFUNDED:  "refunded",  // 환불 완료(소개권 반환·매칭권 환불. 사유·돌려준 금액은 payment_refunds)
} as const;

export type TicketStatus = (typeof TICKET_STATUS)[keyof typeof TICKET_STATUS];

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  [TICKET_STATUS.CONFIRMED]: "결제 완료",
  [TICKET_STATUS.REFUNDED]:  "환불 완료",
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
  ADMIN: "admin", // 운영진이 소개함. 소개 수(소개권)에서 뺀다
  REPLY: "reply", // 나를 선택한 분에게 회원이 직접 답함. 소개 수에서 빼지 않는다
} as const;

/** 소개 반환 사유 (match_introductions.returned_reason). 반환된 소개는 소개 수 차감에서 빠지고(1 반환) 주문 내역에 기록으로 보인다. */
export const INTRO_RETURN = {
  NO_REPLY:  "no_reply",  // 매칭 희망 또는 받은 소개의 응답 기한 만료
  WITHDRAWN: "withdrawn", // 상대가 탈퇴함
  SUSPENDED: "suspended", // 상대가 이용 정지됨
} as const;

export type IntroReturn = (typeof INTRO_RETURN)[keyof typeof INTRO_RETURN];

/** 회원에게는 반환 사유 중 패스의 처리 방식을 구분하지 않는다. */
export const MEMBER_INTRO_RETURN_LABEL: Record<IntroReturn, string> = {
  [INTRO_RETURN.NO_REPLY]:  INTRO_RESPONSE_LABEL[INTRO_RESPONSE.PASS],
  [INTRO_RETURN.WITHDRAWN]: "상대가 탈퇴함",
  [INTRO_RETURN.SUSPENDED]: "상대 이용 정지",
};

/** 관리자 전용. 기한 처리와 직접 응답을 구분한다. */
export const ADMIN_AUTO_PASS_LABEL = "자동 패스";
export const INTRO_RETURN_LABEL: Record<IntroReturn, string> = {
  ...MEMBER_INTRO_RETURN_LABEL,
  [INTRO_RETURN.NO_REPLY]: ADMIN_AUTO_PASS_LABEL,
};

/** 서로 매칭 희망(양쪽 행이 모두 ok)을 부르는 이름. 회원·관리자 화면이 같이 쓴다. */
export const MUTUAL_LABEL = "서로 매칭 희망";

/**
 * 소개권·매칭권 구매 취소·환불 규정. 단일 저장소: 문의 FAQ·랜딩 FAQ·구매 전 확인사항·이용약관 동의·상세페이지가 이 문장을 그대로 쓴다.
 * 매칭권은 "환불"이 아니라, 상대가 사지 않아 연결되지 못하면 쓴 매칭권을 되돌려준다(MATCH_TICKET_RETURN_NOTICE, match-ticket.ts).
 */
export const REFUND_POLICY = [
  "소개권 및 매칭권 환불은 구매일로부터 30일 이내이며 서비스 제공 전인 경우 환불이 가능합니다.",
  "환불을 원하실 경우에는 문의해 주셔야 하며, 임의로 취소할 경우 수수료가 발생할 수 있습니다.",
  "운영진이 직접 취소를 진행한 경우에만 100% 환불이 가능하며, 서비스가 제공된 이후에는 환불이 불가하오니 이용 전 꼭 확인해 주시기 바랍니다.",
] as const;

export const REFUND_POLICY_TEXT = REFUND_POLICY.join(" ");

/** 구매 방법별 지급 명목. 회원이 계좌이체·프립으로 구매해 운영진이 확인한 뒤 지급할 때 쓴다. 주문 화면에는 "무료 ·" 없이 이 이름만 보여 준다. */
/**
 * 결제수단 (payment_purchases.method): 어디서 받았는가. 받은 돈은 모두 운영진 지급으로 들어오므로 지급 한 건마다 하나를 고른다. 단일 저장소.
 * 무료는 결제수단이 아니라 금액 0 이다(받은 금액 payment_purchases.amount). 그래야 "문토에서 무료"·"프립에서 무료"처럼 세분화된다.
 */
export const PAY_METHOD = {
  FRIP:  "frip",  // 프립
  MUNTO: "munto", // 문토
  BANK:  "bank",  // 계좌이체
} as const;

export type PayMethod = (typeof PAY_METHOD)[keyof typeof PAY_METHOD];

export const PAY_METHOD_LABEL: Record<PayMethod, string> = {
  [PAY_METHOD.FRIP]:  "프립",
  [PAY_METHOD.MUNTO]: "문토",
  [PAY_METHOD.BANK]:  "계좌이체",
};

/** 결제수단 선택·필터·매출·수수료 이력은 PAY_METHOD 선언 순서로 표시한다. */
export const PAY_METHODS: readonly PayMethod[] = Object.values(PAY_METHOD);
export const DEFAULT_PAY_METHOD                = PAY_METHODS[0];

export const isPayMethod = (value: unknown): value is PayMethod => PAY_METHODS.some((m) => m === value);

/** 결제 종류 (payment_purchases.kind). 소개권·매칭권은 이용권 종류(TICKET_KIND)와 같고, pick 은 선호 조건 추가(수량 = 개수, 이용권 없음)다. */
export const PURCHASE_KIND = {
  PLAN:  "plan",
  MATCH: "match",
  PICK:  "pick",
} as const;

export type PurchaseKind = (typeof PURCHASE_KIND)[keyof typeof PURCHASE_KIND];

export const PURCHASE_KIND_LABEL: Record<PurchaseKind, string> = {
  [PURCHASE_KIND.PLAN]:  "소개권",
  [PURCHASE_KIND.MATCH]: "매칭권",
  [PURCHASE_KIND.PICK]:  "선호 조건",
};

const LIFETIME_NAME  = "평생소개권"; // ticket_plans 의 평생소개권 행(unlimited, 마이그레이션 052) 이름과 같다. 빌드 때 그리는 랜딩·상세페이지가 DB 를 읽지 않아 이름을 여기 둔다

/**
 * 오픈 기간 이벤트. 기간은 정하지 않고 "오픈 기간 한정"으로만 알린다. 이벤트 상품은 items 순서대로 번호를 붙여 보여 주고, 회원은 그중 하나를 고른다.
 * 1. 평생소개권: 소개 횟수 제한 없음 + 선호 조건 기본 개수. 매칭권은 포함하지 않는다(서로 매칭 희망이 된 뒤 따로 구매). 한 계정에 한 번만 받는다(purchases.ts).
 * 2. Basic 소개권 + 매칭권 1회: 운영진이 Basic 소개권과 매칭권 1장을 함께 지급한다. 소개 수 8은 ticket_plans 의 Basic 과 같은 값이다(랜딩은 빌드 때 그려 DB 를 읽지 않는다).
 * 운영진이 신청을 확인하고 이 명목으로 직접 지급한다. 랜딩·상세페이지·멘트·문의·운영 정책 안내가 이 문구를 같이 쓴다.
 */
export const OPEN_EVENT = {
  reason:   "오픈 이벤트",      // 지급 명목(payment_purchases.reason). 예전 "오픈 기념 이벤트" 지급 기록은 그대로 남는다
  title:    "오픈 기간 이벤트",
  period:   "오픈 기간 한정",
  planName: LIFETIME_NAME,      // 가격의 원본은 DB ticket_plans.price(평생소개권 행, unlimited). 서버는 getLifetimePrice 로 읽는다
  package:  `소개 횟수 제한 없음 + 선호 조건 ${PREF_PICK_LIMIT.DEFAULT}개 선택`, // 평생소개권 구성(가격 표현 없음). 상세페이지는 " + "로 나눠 칩으로 그린다
  femaleMatchTickets: 5, // 문토에서 신청한 여성 회원에게 더 주는 매칭권 수(운영진이 가입 승인 뒤 이 명목으로 지급한다. 문토 상세페이지 글·운영 정책 안내가 읽는다)
  items: [
    {
      name:  LIFETIME_NAME,
      key:   "event-lifetime",
      body:  `소개 횟수 제한 없이 계속 소개받아요. 원하는 선호 조건 중 ${PREF_PICK_LIMIT.DEFAULT}개를 선호 조건으로 골라요. 한 계정에 한 번만 받을 수 있고, 매칭권은 포함되지 않아요.`,
      short: `소개 횟수 제한 없이 계속 소개 + 선호 조건 ${PREF_PICK_LIMIT.DEFAULT}개`, // 멘트·글 상세페이지의 한 줄 구성
      grant: `소개권 "${LIFETIME_NAME}"`,
    },
    {
      name:  "Basic 소개권 + 매칭권 1회",
      key:   "event-basic",
      body:  `소개를 8회 받고, 원하는 선호 조건 중 ${PREF_PICK_LIMIT.DEFAULT}개를 선호 조건으로 골라요. 매칭권 1회가 포함돼, 처음으로 서로 매칭 희망이 되었을 때 바로 쓰여요.`,
      short: `소개 8명 + 선호 조건 ${PREF_PICK_LIMIT.DEFAULT}개 + 연락처 공개용 매칭권 1회`,
      grant: "소개권 \"Basic\"과 매칭권 1장",
    },
  ],
} as const;

/**
 * 운영진 직접 지급(payment_purchases). 소개권은 한 장, 매칭권은 보유 수, 선호 조건은 추가 개수로 준다. 받은 금액과 결제수단(PAY_METHOD)도 함께 남긴다.
 * 명목은 아래 정해진 항목이나 직접 입력한 문구다(회원이 주문 화면에서 본다). 결제수단은 명목에 적지 않고 method 로 남긴다.
 */
export const PURCHASE_REASONS = [OPEN_EVENT.reason, "구매 확인", "이벤트 보상", "오류·불편 보상", "환불 대체", "신규 가입 혜택"] as const;

export const PURCHASE_LIMITS = {
  REASON_MAX:   100, // payment_purchases.reason VARCHAR(100)
  QUANTITY_MAX: 50,  // 매칭권 한 번에 줄 수 있는 장수
  AMOUNT_MAX:   10_000_000, // payment_purchases.amount CHECK 와 같은 값(1명당 받은 금액)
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

/** 소개권의 소개 수 표시. 예) "소개 8명", 평생소개권은 "소개 무제한". 회원·관리자 화면의 소개권 이름 옆에 같이 쓴다. */
export const planCountText = (plan: { profileCount: number; unlimited: boolean }): string => (plan.unlimited ? "소개 무제한" : `소개 ${plan.profileCount}명`);

/** 남은 소개 수 표시. 평생소개권(남은 수 Infinity)은 "무제한". 예) "3명" */
export const formatRemaining = (remaining: number): string => (Number.isFinite(remaining) ? `${remaining}명` : "무제한");

/** 금액 표시. 예) 29,000원. 무료 상품은 0원 대신 무료로 표시한다. 미설정 상품은 호출하는 곳에서 제외한다. */
export const formatPrice = (price: number): string => (price === 0 ? "무료" : `${price.toLocaleString("ko-KR")}원`);

/** 지급의 금액 칸 표시. 돈을 받은 지급은 "29,000원 · 계좌이체", 받지 않은 지급(0원)은 "무료 · 명목". */
export const purchasePriceLabel = (grant: { amount: number; method: string; reason: string }): string =>
  grant.amount > 0
    ? `${grant.amount.toLocaleString("ko-KR")}원 · ${PAY_METHOD_LABEL[grant.method as PayMethod] ?? grant.method}`
    : `무료 · ${grant.reason}`;

/** 출생연도를 "30대 초반"처럼 대략적인 나이대로 바꾼다. 나를 선택한 분을 매칭권 구매 전에 알려 줄 때 쓴다. */
export function ageBand(birthYear: number, year: number): string {
  const age  = koreanAge(year, birthYear);
  const tens = Math.floor(age / 10) * 10;
  const unit = age % 10;

  return `${tens}대 ${unit <= 3 ? "초반" : unit <= 6 ? "중반" : "후반"}`;
}
