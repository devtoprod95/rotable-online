/**
 * 소개 추천 설정의 항목 이름·설명·범위. 단일 저장소. 값은 DB(match_settings 한 행)에 있고 관리자 "추천 설정" 화면에서 고친다.
 * 정렬 판정 자체는 introduction-rules.ts 의 compareCandidates 한 곳이 이 키 순서대로 한다.
 * 클라이언트(설정 화면)에서도 쓰므로 서버 전용 코드를 넣지 않는다.
 */

/** 받는 회원의 중요 조건을 모두 충족해야 추천한다. 소개의 1원칙이라 설정하지 않고 항상 맨 앞에서 본다. */
export const RECOMMEND_GATE = {
  label:       "받는 회원의 중요 조건을 모두 충족",
  description: "추천은 이 조건을 만족한 분만 해요(고정). 못 맞춘 분은 다른 후보에 빨간 글씨로 보여요.",
} as const;

export const RECOMMEND_SORTS = [
  { key: "reverse_picks", label: "상대의 중요 조건 충족", description: "후보가 고른 중요 조건을 받는 회원이 많이 맞출수록 앞에. 서로 조건이 맞아야 매칭 희망으로 이어지기 쉬워요." },
  { key: "reverse_all",   label: "상대의 전체 선호 조건 충족", description: "후보가 정한 모든 선호 조건(중요 조건이 아닌 것 포함)을 받는 회원이 많이 맞출수록 앞에." },
  { key: "recent",        label: "최근 접속", description: "기준 일수 안에 접속한 분을 앞에. 답을 빨리 해 매칭이 빨리 이어져요." },
  { key: "score",         label: "점수", description: "운영진 조정 + 매칭 희망을 받을 때마다 쌓이는 점수가 높은 순." },
  { key: "ok_count",      label: "받은 매칭 희망 수", description: "다른 회원에게 매칭 희망을 받은 횟수가 많은 순." },
  { key: "newest",        label: "최근 가입", description: "나중에 가입한 분을 앞에." },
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

/** 정렬 기준 이름(설정 화면·설명 문장). */
export const recommendSortLabel = (key: RecommendSortKey): string => RECOMMEND_SORTS.find((s) => s.key === key)?.label ?? key;

/** 지금 적용 중인 추천 순서를 한 줄 문장으로. 예) ① 받는 회원의 중요 조건을 모두 충족 → ② 상대의 중요 조건 충족 → … */
export function describeRecommendOrder(settings: RecommendSettings): string {
  const steps = [RECOMMEND_GATE.label, ...settings.sortKeys.map((key) => (key === "recent" ? `최근 ${settings.recentActiveDays}일 접속` : recommendSortLabel(key)))];

  return steps.map((label, i) => `${String.fromCharCode(0x2460 + i)} ${label}`).join(" → ");
}
