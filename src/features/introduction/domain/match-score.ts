/**
 * 회원 점수(소개할 때 인기 있는 회원을 구분하는 점수). 단일 저장소. (설명: docs/product/introduction-logic.md)
 * - 원본은 match_score_entries(점수 변동 기록)이고, member_accounts.match_score 는 그 합계 복사본이다(기록을 추가하면 DB 트리거가 같이 더한다).
 * - 항목 이름은 여기 SCORE_ITEM_LABEL 한 곳에서만 정한다. 운영진이 직접 주는 점수와, 매칭 희망을 받을 때 자동으로 쌓이는 점수가 있다.
 * - 내 정보에는 본인의 합계와 점수 정책만 표시한다.
 */
export const SCORE_ITEM = {
  ADMIN:  "admin",
  CHOSEN: "chosen", // 매칭 희망을 받음. 누가 보냈는지는 그 소개 행(introduction_id)의 member_id
} as const;

export type ScoreItem = (typeof SCORE_ITEM)[keyof typeof SCORE_ITEM];

export const SCORE_ITEM_LABEL: Record<ScoreItem, string> = {
  [SCORE_ITEM.ADMIN]:  "운영진 조정",
  [SCORE_ITEM.CHOSEN]: "매칭 희망 받음",
};
// 매칭 희망을 한 번 받을 때 더하는 점수는 추천 설정(match_settings.chosen_points)에서 정한다. 소개 행 하나에 한 번만 생긴다(introduction_id 유니크).

export const SCORE_ADJUST = {
  MAX:        100, // 한 번에 줄 수 있는 점수(±)
  REASON_MAX: 200,
} as const;
