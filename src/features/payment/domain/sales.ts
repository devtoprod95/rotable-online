import { GRANT_KIND, PAY_METHOD, type GrantKind, type PayMethod } from "@/features/payment/domain/payment";

/**
 * 매출 화면의 값. 매출은 저장하지 않고 조회할 때 payment_grants(amount·method)에서 센다. 원본은 그 표 한 곳이다.
 * 매출 = 받은 금액(amount) 합계. 무료(free) 지급과 금액을 넣지 않은 지급(0원)은 합계에 0원으로 들어간다.
 * 환불은 빼지 않는다(환불 금액은 따로 저장하지 않는다. 환불은 환불 · 반환 화면에서 본다).
 */
export interface SalesSeries {
  labels: string[];
  unit:   "day" | "month";                    // 기간이 길면(WEEKLY_OVER_DAYS 초과) 달별로 묶는다
  data:   Record<string, number[]>;           // 결제수단 → labels 와 같은 길이의 금액 배열
}

export interface SalesRow {
  id:         number;
  memberId:   number;
  memberName: string;
  photoId:    number | null; // 회원 얼굴 사진 첫 장(썸네일). null = 없음(탈퇴 등)
  kind:       GrantKind;
  quantity:   number;
  method:     PayMethod;
  amount:     number;
  reason:     string;
  adminName:  string | null;
  createdAt:  Date;
}

export interface SalesSummary {
  total:     number;                                                // 받은 금액 합계(원)
  paidCount: number;                                                // 돈을 받은 지급 수(amount > 0)
  freeCount: number;                                                // 무료 지급 수(amount = 0)
  byMethod:  { method: PayMethod; count: number; free: number; amount: number }[]; // count 는 돈을 받은 건수, free 는 무료(0원) 건수
  byKind:    { kind: GrantKind; count: number; amount: number }[];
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
  kind:   GrantKind | null;
  pay:    SalesPayFilter;
}

export const NO_SALES_FILTER: SalesFilter = { type: "name", q: "", method: null, kind: null, pay: "all" };

export const SALES_KINDS: GrantKind[] = [GRANT_KIND.PLAN, GRANT_KIND.MATCH, GRANT_KIND.PICK];

/** 날짜별 막대가 이보다 많으면 달별로 묶는다. */
export const SALES_MONTHLY_OVER_DAYS = 92;

/** 금액 표시. 예) 1,234,000원 */
export const won = (amount: number): string => `${amount.toLocaleString("ko-KR")}원`;
