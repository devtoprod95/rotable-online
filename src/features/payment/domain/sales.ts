import { PURCHASE_KIND, PAY_METHOD, type PurchaseKind, type PayMethod } from "@/features/payment/domain/payment";

/**
 * 매출 화면의 값. 매출은 저장하지 않고 조회할 때 결제 payment_purchases(amount·method)에서 센다. 원본은 그 표 한 곳이다.
 * 매출 = 받은 금액(amount, 회원이 낸 총액) 합계. 무료 지급(0원)은 합계에 0원으로 들어간다.
 * 수수료 = 받은 금액 × 지급 날짜에 적용 중인 수수료율(payment_fee_rates). 정산액 = 받은 금액 - 수수료. 둘 다 저장하지 않고 계산한다(feeOf·rateOn).
 * 환불 = 돌려준 금액(payment_refunds.amount, 환불할 때 운영진이 적는다) 합계. 환불한 날 기준으로 센다. 환불 후 매출 = 받은 금액 - 환불.
 * 정산액 = 받은 금액 - 환불 - 수수료. 플랫폼 수수료는 환불해도 돌려받지 못한다고 보고 받은 금액 기준으로 둔다.
 */
export interface SalesSeries {
  labels: string[];
  unit:   "day" | "month";                    // 기간이 길면(WEEKLY_OVER_DAYS 초과) 달별로 묶는다
  data:   Record<string, number[]>;           // 결제수단 → labels 와 같은 길이의 받은 금액 배열
  net:    Record<string, number[]>;           // 결제수단 → 정산액 배열(같은 길이)
}

export interface SalesRow {
  id:         number;
  memberId:   number;
  memberName: string;
  photoId:    number | null; // 회원 얼굴 사진 첫 장(썸네일). null = 없음(탈퇴 등)
  kind:       PurchaseKind;
  quantity:   number;
  method:     PayMethod;
  amount:     number;
  fee:        number;        // 수수료(계산값)
  ratePercent: number;       // 적용한 수수료율(%)
  reason:     string;
  adminName:  string | null;
  createdAt:  Date;
}

export interface SalesSummary {
  total:     number;                                                // 받은 금액 합계(원)
  refund:    number;                                                // 환불 합계(기간 안에 환불한 금액)
  refundCount: number;                                              // 환불 건수(0원 반환 포함)
  fee:       number;                                                // 수수료 합계
  net:       number;                                                // 정산액 합계(total - refund - fee)
  paidCount: number;                                                // 돈을 받은 지급 수(amount > 0)
  freeCount: number;                                                // 무료 지급 수(amount = 0)
  byMethod:  { method: PayMethod; count: number; free: number; amount: number; refund: number; fee: number; rate: number }[]; // count 는 돈을 받은 건수, free 는 무료(0원) 건수, rate 는 오늘 적용 중인 수수료율
  byKind:    { kind: PurchaseKind; count: number; amount: number; refund: number; fee: number }[];
  rates:     FeeRate[];                                             // 수수료율 이력(결제수단별 최신순)
  series:    SalesSeries;
  recent:    SalesRow[];                                            // 지급 내역(최근 순, 검색·필터 적용)
}

/** 매출 차트·표에 그리는 결제수단. 쌓는 순서. */
export const SALES_METHODS: PayMethod[] = [PAY_METHOD.BANK, PAY_METHOD.FRIP, PAY_METHOD.MUNTO];

/** 유료·무료 필터: 전체 · 유료(받은 금액 있음) · 무료(0원). 주소의 ?pay= 값. */
export const SALES_FILTERS = [
  { value: "all",  label: "전체" },
  { value: "paid", label: "유료" },
  { value: "free", label: "무료(0원)" },
] as const;

export type SalesPayFilter = (typeof SALES_FILTERS)[number]["value"];

/** 매출 검색어 기준(회원). 주소의 ?type= 값. */
export const SALES_SEARCH_TYPES = [
  { value: "name",  label: "회원 이름" },
  { value: "phone", label: "휴대폰 번호" },
] as const;

export type SalesSearchType = (typeof SALES_SEARCH_TYPES)[number]["value"];

/** 매출 검색·필터. 합계·차트·표·결제 내역 모두 같은 조건으로 거른다. null = 전체. */
export interface SalesFilter {
  type:   SalesSearchType;
  q:      string;
  method: PayMethod | null;
  kind:   PurchaseKind | null;
  pay:    SalesPayFilter;
}

export const NO_SALES_FILTER: SalesFilter = { type: "name", q: "", method: null, kind: null, pay: "all" };

export const SALES_KINDS: PurchaseKind[] = [PURCHASE_KIND.PLAN, PURCHASE_KIND.MATCH, PURCHASE_KIND.PICK];

/**
 * 결제 관리 목록 한 줄 = 결제(payment_purchases) 한 건. 매출과 같은 표를 읽어 두 화면의 건수·금액이 같다.
 * 소개권 이름·사용·환불은 결제에 연결된 이용권(payment_tickets.purchase_id)과 환불(payment_refunds)에서 읽는다(저장하지 않는다).
 * used = 이 결제에서 나온 이용권 수(소개권 1, 매칭권은 쓴 장수, 선호 조건은 이용권이 없어 0). refunded = 그중 환불·반환한 이용권 수.
 */
export interface PaymentRow {
  id:           number;
  memberId:     number;
  memberName:   string;
  memberPhone:  string;
  kind:         PurchaseKind;
  planName:     string | null;
  quantity:     number;
  amount:       number;
  method:       PayMethod;
  reason:       string;
  adminName:    string | null; // NULL = 시스템(이벤트 등) 또는 지워진 관리자
  used:         number;
  refunded:     number;
  refundAmount: number;
  createdAt:    Date;
}

/** 결제 관리 정렬. 첫 값(최신순)이 기본. */
export const PAYMENT_SORTS = [
  { value: "newest", label: "결제 최신순" },
  { value: "oldest", label: "결제 오래된순" },
  { value: "amount", label: "금액 높은순" },
] as const;

export type PaymentSort = (typeof PAYMENT_SORTS)[number]["value"];

/** 결제 한 건의 상품 표시. 예) "소개권 Basic", "매칭권 +2장", "선호 조건 +1개". 결제 관리·매출이 같이 쓴다. */
export const grantProductText = (g: { kind: PurchaseKind; planName: string | null; quantity: number }): string =>
  g.kind === PURCHASE_KIND.PLAN ? `소개권 ${g.planName ?? ""}`.trim() : g.kind === PURCHASE_KIND.MATCH ? `매칭권 +${g.quantity}장` : `선호 조건 +${g.quantity}개`;

/** 날짜별 막대가 이보다 많으면 달별로 묶는다. */
export const SALES_MONTHLY_OVER_DAYS = 92;

/** 금액 표시. 예) 1,234,000원 */
export const won = (amount: number): string => `${amount.toLocaleString("ko-KR")}원`;

/** 수수료율 한 행(payment_fee_rates). startsOn 은 한국 시간 날짜 "2026-12-11". */
export interface FeeRate {
  id:          number;
  method:      PayMethod;
  ratePercent: number;
  startsOn:    string;
}

/** 그 날짜(한국 시간 "YYYY-MM-DD")에 적용 중인 결제수단의 수수료율(%). 시작일이 그날 이전인 행 중 가장 늦은 것. 없으면 0. 수수료율 판정은 여기 한 곳. */
export function rateOn(rates: FeeRate[], method: string, date: string): number {
  return rates.filter((r) => r.method === method && r.startsOn <= date).sort((a, b) => (a.startsOn < b.startsOn ? 1 : -1))[0]?.ratePercent ?? 0;
}

/** 받은 금액의 수수료(원 단위 반올림). */
export const feeOf = (amount: number, ratePercent: number): number => Math.round((amount * ratePercent) / 100);

export const FEE_RATE_MAX = 100;
