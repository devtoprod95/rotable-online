/**
 * 유입 경로(?src=) 추적의 값 원본. 안내 링크 끝에 `?src=munto` 처럼 붙이면 홈 접속이 그 경로로 기록된다(marketing_visits.source).
 * 값 목록을 고치면 마이그레이션 053 의 컬럼 comment 도 함께 고친다.
 */

export const TRAFFIC_PARAM = "src";

/** 링크에 붙이는 경로. 이 밖의 ?src= 값은 other, 값이 없으면 direct 로 기록해 임의 문자열이 쌓이지 않게 한다. */
export const TRAFFIC_SOURCE = {
  MUNTO:   "munto",
  FRIP:    "frip",
  OFFLINE: "offline",
  OTHER:   "other",
  DIRECT:  "direct",
} as const;

export type TrafficSource = (typeof TRAFFIC_SOURCE)[keyof typeof TRAFFIC_SOURCE];

export const TRAFFIC_SOURCE_LABEL: Record<TrafficSource, string> = {
  munto:   "문토",
  frip:    "프립",
  offline: "오프라인 로테이블",
  other:   "기타 링크",
  direct:  "직접 접속(링크 없음)",
};

/** 링크로 안내하는 경로(관리자 화면의 링크 목록). */
export const LINKED_SOURCES: TrafficSource[] = [TRAFFIC_SOURCE.MUNTO, TRAFFIC_SOURCE.FRIP, TRAFFIC_SOURCE.OFFLINE];

/** 경로별 카드·요약에 늘 보여 주는 경로: 안내 링크 경로 + 직접 접속(링크 없이 주소로 들어온 접속). */
export const DISPLAY_SOURCES: TrafficSource[] = [...LINKED_SOURCES, TRAFFIC_SOURCE.DIRECT];

/** 화면 순서. 마지막 항목(untracked)은 접속 기록 없이 가입한 회원이라 접속 수는 없다. */
export const UNTRACKED = "untracked";
export const TRAFFIC_ROW_ORDER: (TrafficSource | typeof UNTRACKED)[] = [...LINKED_SOURCES, TRAFFIC_SOURCE.OTHER, TRAFFIC_SOURCE.DIRECT, UNTRACKED];
export const UNTRACKED_LABEL = "접속 기록 없음(추적 전 가입 등)";

/** 주소의 ?src= 값을 경로로. 없으면 direct, 모르는 값은 other. */
export function parseTrafficSource(raw: unknown): TrafficSource {
  if (typeof raw !== "string" || raw.trim() === "") {
    return TRAFFIC_SOURCE.DIRECT;
  }

  const value = raw.trim().toLowerCase();

  return LINKED_SOURCES.find((source) => source === value) ?? TRAFFIC_SOURCE.OTHER;
}

/** 안내 주소에 ?src= 를 붙인다(이미 있으면 바꾼다). 주소 형식이 아니면 그대로 돌려준다. */
export function trackedUrl(url: string, source: TrafficSource): string {
  try {
    const next = new URL(url);
    next.searchParams.set(TRAFFIC_PARAM, source);

    return next.toString();
  } catch {
    return url;
  }
}

/** 접속 기록 보관 일수. 이 기간이 지난 접속은 스냅샷(marketing_visit_snapshot)로만 남기고, 가입하지 않은 접속은 지운다. 가입한 접속은 그 회원의 유입 경로 원본이라 남긴다. 지난 기록 중 가입 회원에 연결되지 않은 것만 지운다(연결된 기록은 그 회원의 유입 경로 원본이라 남긴다). */
export const VISIT_KEEP_DAYS = 7;

/** 접속 기록 id 를 담는 쿠키. 가입할 때 읽어 회원에 연결한다. */
export const VISIT_COOKIE      = "visit";
export const VISIT_COOKIE_DAYS = VISIT_KEEP_DAYS; // 쿠키가 가리키는 접속 기록이 지워지면 연결할 수 없으므로 보관 기간과 같게 둔다

/** 유입 경로 기간 선택(대시보드·유입 경로 화면 공통). 첫 항목이 기본값이다. days = null 은 전체 기간. */
export const TRAFFIC_PERIODS = [
  { value: "all", label: "전체",      days: null },
  { value: "7",   label: "최근 7일",  days: 7 },
  { value: "30",  label: "최근 30일", days: 30 },
] as const;

export type TrafficPeriod = (typeof TRAFFIC_PERIODS)[number];

/** 주소의 ?days= 값을 기간으로. 모르는 값은 기본(전체). */
export const parseTrafficPeriod = (raw: string | undefined): TrafficPeriod => TRAFFIC_PERIODS.find((p) => p.value === raw) ?? TRAFFIC_PERIODS[0];

/** 기간 선택 링크의 쿼리. 기본(전체)은 붙이지 않는다. */
export const periodQuery = (period: TrafficPeriod): string => (period.value === TRAFFIC_PERIODS[0].value ? "" : `?days=${period.value}`);

/** 비율 문구. 나누는 수가 0이면 "-". 소수 첫째 자리까지. */
export const rateText = (part: number, whole: number): string => (whole === 0 ? "-" : `${Math.round((part / whole) * 1000) / 10}%`);

/** 경로 카드의 아이콘(Tabler 아이콘 이름). */
export const TRAFFIC_SOURCE_ICON: Record<TrafficSource, string> = {
  munto:   "users-group",
  frip:    "ticket",
  offline: "map-pin",
  other:   "link",
  direct:  "world",
};
