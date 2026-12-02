/** 목록 공통: 한 페이지 크기, 쪽 번호·검색어 해석, 주소 만들기. 관리자 목록은 모두 이 규칙을 쓴다. */
export const PAGE_SIZE = 20;

/** 주소의 page 값을 1 이상의 정수로. 이상한 값은 1. */
export function parsePage(value: string | undefined): number {
  const n = Number(value);

  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/** 검색어를 다듬는다(앞뒤 공백 제거, 너무 길면 자름). */
export const parseQuery = (value: string | undefined): string => (value ?? "").trim().slice(0, 50);

export const totalPagesOf = (total: number, size: number = PAGE_SIZE): number => Math.max(1, Math.ceil(total / size));

/** 값이 있는 것만 모아 `?a=1&b=2` 를 만든다. 없으면 빈 문자열. */
export function buildQuery(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }

  const text = search.toString();

  return text === "" ? "" : `?${text}`;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page:  number; // 실제로 조회한 쪽(범위를 넘으면 마지막 쪽으로 맞춘 값)
  size:  number;
}

/** 쪽 번호가 마지막 쪽을 넘으면 마지막 쪽으로 맞춘다. */
export const clampPage = (page: number, total: number, size: number = PAGE_SIZE): number => Math.min(page, totalPagesOf(total, size));

/** 주소의 값이 허용 목록 안에 있으면 그 값, 아니면 기본값. 검색 대상·상태 같은 선택값을 안전하게 읽는다. */
export function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.find((a) => a === value) ?? fallback;
}
