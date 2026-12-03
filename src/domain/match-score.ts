/**
 * 회원 점수(소개할 때 인기 있는 회원을 구분하는 점수). 단일 저장소. (설명: docs/product/introduction-logic.md)
 * - 원본은 match_score_entries(점수 변동 기록)이고, member_accounts.match_score 는 그 합계 복사본이다(기록을 추가하면 DB 트리거가 같이 더한다).
 * - 항목 이름은 여기 SCORE_ITEM_LABEL 한 곳에서만 정한다. 지금은 운영진이 직접 주는 점수뿐이다.
 * - 회원 화면에는 점수를 보여 주지 않는다.
 */
export const SCORE_ITEM = {
  ADMIN: "admin",
} as const;

export type ScoreItem = (typeof SCORE_ITEM)[keyof typeof SCORE_ITEM];

export const SCORE_ITEM_LABEL: Record<ScoreItem, string> = {
  [SCORE_ITEM.ADMIN]: "운영진 조정",
};

export const SCORE_ADJUST = {
  MAX:        100, // 한 번에 줄 수 있는 점수(±)
  REASON_MAX: 200,
} as const;
