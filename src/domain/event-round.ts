/**
 * 행사(EventRound) 도메인 상수와 판정 규칙.
 * 원본: rotable app/Models/EventRound.php — 규칙은 docs/domain/rules.md 참고.
 * 프레임워크/DB 에 의존하지 않는 순수 함수만 둔다.
 */

export const EVENT_TYPE = {
  WINE: "wine", // 와인파티
  ONE:  "one",  // 1:1 소개팅
} as const;

export const EVENT_STATUS = {
  PENDING: "P", // 대기
  STARTED: "S", // 진행
  VOTING:  "V", // 매칭중
  CLOSED:  "X", // 종료
} as const;

export type EventType   = (typeof EVENT_TYPE)[keyof typeof EVENT_TYPE];
export type EventStatus = (typeof EVENT_STATUS)[keyof typeof EVENT_STATUS];

/** 종료 후 회원이 접근할 수 있는 일수 */
export const MEMBER_ACCESS_DAYS = 2;

export interface EventRoundLike {
  type:          EventType;
  status:        EventStatus;
  eventTime:     Date | null;
  currentRound:  number;
  rotationLimit: number | null;
}

export function isOneToOne(event: Pick<EventRoundLike, "type">): boolean {
  return event.type === EVENT_TYPE.ONE;
}

export function isVotingOpen(event: Pick<EventRoundLike, "status">): boolean {
  return event.status === EVENT_STATUS.VOTING;
}

/** 지금 매칭 선택/수정이 가능한가 (1:1 은 S·V, 와인파티는 V) */
export function isMatchSelectable(event: Pick<EventRoundLike, "type" | "status">): boolean {
  if (isOneToOne(event)) {
    return event.status === EVENT_STATUS.STARTED || event.status === EVENT_STATUS.VOTING;
  }

  return isVotingOpen(event);
}

/** 자동 투표 마감 시각: 행사 다음 날 오전 9시 */
export function votingClosesAt(eventTime: Date | null): Date | null {
  if (eventTime === null) {
    return null;
  }

  const closes = new Date(eventTime);
  closes.setDate(closes.getDate() + 1);
  closes.setHours(9, 0, 0, 0);

  return closes;
}

/** 종료된 행사의 회원 접근 만료 시각 (종료가 아니면 null) */
export function memberAccessExpiresAt(event: Pick<EventRoundLike, "status" | "eventTime">): Date | null {
  if (event.status !== EVENT_STATUS.CLOSED || event.eventTime === null) {
    return null;
  }

  const expires = new Date(event.eventTime);
  expires.setDate(expires.getDate() + MEMBER_ACCESS_DAYS);

  return expires;
}

/**
 * t턴의 테이블 번호. 턴별 자리는 저장하지 않고 기준(홈) 자리 + 현재 턴으로 계산한다.
 * 여자는 고정, 남자는 2턴부터 table_no 오름차순으로 (round-1)칸 이동(순환).
 */
export function seatedTableNoFor(
  round:       number,
  isFemale:    boolean,
  homeTableNo: number,
  tableNos:    number[],
): number {
  if (tableNos.length === 0 || isFemale || round <= 1) {
    return homeTableNo;
  }

  const index = tableNos.indexOf(homeTableNo);
  if (index === -1) {
    return homeTableNo;
  }

  return tableNos[(index + (round - 1)) % tableNos.length];
}

/** 마지막 턴: rotationLimit 이 있으면 min(limit, 테이블 수), 없으면 테이블 수 */
export function maxRound(tableCount: number, rotationLimit: number | null): number {
  if (tableCount <= 0) {
    return 0;
  }

  const limit = rotationLimit ?? 0;

  return limit > 0 ? Math.min(limit, tableCount) : tableCount;
}

export function isLastRound(currentRound: number, tableCount: number, rotationLimit: number | null): boolean {
  const max = maxRound(tableCount, rotationLimit);

  return max > 0 && currentRound >= max;
}
