/**
 * 오픈 기간 이벤트 선착순 인원. 값의 원본은 환경변수 OPEN_EVENT_LIMIT 하나다(Railway·.env). 숫자(1 이상 정수)가 아니면 선착순 문구를 모두 숨긴다.
 * 이 인원은 홍보 문구에만 쓰이고, 실제 혜택 지급은 운영진이 직접 한다(자동으로 마감하지 않는다).
 * 읽는 곳: 홈 화면(사이트 첫 화면), 관리자 안내·초대 멘트. 문구는 여기서만 만든다.
 */
export const OPEN_EVENT_LIMIT_ENV = "OPEN_EVENT_LIMIT";

export function parseOpenEventLimit(raw: string | undefined): number | null {
  const value = Number(raw?.trim());

  return Number.isSafeInteger(value) && value >= 1 ? value : null;
}

export const FIRST_COME = {
  /** 배지·강조 문구 */
  badge:  (limit: number): string => `선착순 ${limit}명`,
  /** 멘트·홈 화면의 핵심 한 줄: 한정 + 마감되면 바로 종료(서두를 이유를 정직하게 알린다) */
  line:   (limit: number): string => `🔥 선착순 ${limit}명 한정! 마감되면 이벤트가 바로 종료돼요.`,
  /** 행동을 이끄는 마무리 문구(가입·심사에는 비용이 들지 않는다는 사실을 함께 말해 부담을 줄인다) */
  action: (limit: number): string => `선착순 ${limit}명 안에 들 수 있도록 마감 전에 먼저 가입해 두세요. 가입과 심사는 결제 없이 할 수 있어요.`,
} as const;
