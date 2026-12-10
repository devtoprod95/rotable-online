/**
 * 소개 추천 설정의 항목 이름·설명·범위. 단일 저장소. 값은 DB(match_settings 한 행)에 있고 관리자 "추천 설정" 화면에서 고친다.
 * 정렬 판정 자체는 introduction-rules.ts 의 compareCandidates 한 곳이 이 키 순서대로 한다.
 * 클라이언트(설정 화면)에서도 쓰므로 서버 전용 코드를 넣지 않는다.
 */

/** 받는 회원의 선호 조건을 모두 충족해야 추천한다. 소개의 1원칙이라 설정하지 않고 항상 맨 앞에서 본다. */
export const RECOMMEND_GATE = {
  label:       "회원이 '꼭'이라고 고른 조건에 맞는 사람만",
  description: "회원이 선호 조건으로 고른 것을 모두 만족해야 추천돼요. 이건 바꿀 수 없어요.",
  example:     "회원이 '비흡연자'와 '서울'을 꼭 조건으로 골랐다면, 둘 다 맞는 사람만 추천",
} as const;

/** 정렬 기준. 운영자가 읽는 말로 쓴다(label = 무엇을 먼저, description = 설명 한 줄, example = 예시). */
export const RECOMMEND_SORTS = [
  { key: "reverse_picks", label: "상대도 이 회원을 좋아할 사람",     description: "후보가 '꼭'이라고 고른 조건에 이 회원이 맞으면 앞으로.",            example: "후보가 '비흡연자만'을 꼭 조건으로 골랐고, 이 회원이 비흡연자" },
  { key: "reverse_all",   label: "상대가 원하는 조건에 더 맞는 사람", description: "후보가 적어 둔 나머지 조건(나이·키·지역 등)에 이 회원이 많이 맞을수록 앞으로.", example: "후보가 '30~35세, 170cm 이상'을 원하고 이 회원이 둘 다 맞으면 하나만 맞는 사람보다 앞" },
  { key: "recent",        label: "요즘 접속한 사람",                 description: "최근 며칠 안에 들어온 사람을 앞으로. 답이 빨라 매칭이 빨리 돼요.",   example: "어제 들어온 사람이 한 달 전에 들어온 사람보다 앞" },
  { key: "score",         label: "점수 높은 사람",                   description: "운영진이 준 점수 + 매칭 희망을 받을 때마다 쌓인 점수가 높을수록 앞으로.", example: "10점인 사람이 3점인 사람보다 앞" },
  { key: "ok_count",      label: "매칭 희망 많이 받은 사람",          description: "다른 회원에게 매칭 희망을 많이 받은(인기 많은) 사람을 앞으로.",      example: "매칭 희망을 5번 받은 사람이 1번 받은 사람보다 앞" },
  { key: "newest",        label: "새로 가입한 사람",                 description: "최근에 가입한 사람을 앞으로.",                                    example: "어제 가입한 사람이 지난달 가입한 사람보다 앞" },
] as const;

export type RecommendSortKey = (typeof RECOMMEND_SORTS)[number]["key"];

export const RECOMMEND_SORT_KEYS: RecommendSortKey[] = RECOMMEND_SORTS.map((s) => s.key);

export const isRecommendSortKey = (value: unknown): value is RecommendSortKey => typeof value === "string" && (RECOMMEND_SORT_KEYS as string[]).includes(value);

export const RECOMMEND_LIMITS = {
  RECENT_DAYS_MIN:   1,
  RECENT_DAYS_MAX:   60,
  CHOSEN_POINTS_MIN: 0, // 0 = 매칭 희망을 받아도 점수를 쌓지 않음
  CHOSEN_POINTS_MAX: 10,
} as const;

export interface RecommendSettings {
  sortKeys:         RecommendSortKey[]; // 켠 기준을 우선순위대로. 없는 키는 끔
  recentActiveDays: number;
  chosenPoints:     number;
}
