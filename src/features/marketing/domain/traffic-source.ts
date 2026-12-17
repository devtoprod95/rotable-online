/**
 * 유입 경로(?src=) 추적의 값 원본. 안내 링크 끝에 `?src=munto` 처럼 붙이면 홈 접속이 그 경로로 기록된다(marketing_visits.source).
 * 값 목록을 고치면 마이그레이션 053 의 컬럼 comment 도 함께 고친다.
 */

export const TRAFFIC_PARAM = "src";

/** 링크에 붙이는 경로. 이 밖의 ?src= 값은 other, 값이 없으면 direct 로 기록해 임의 문자열이 쌓이지 않게 한다. */
export const TRAFFIC_SOURCE = {
  MUNTO:   "munto",
  FRIP:    "frip",
  NAVER:   "naver",
  OPENCHAT: "openchat",
  OFFLINE: "offline",
  OTHER:   "other",
  DIRECT:  "direct",
} as const;

export type TrafficSource = (typeof TRAFFIC_SOURCE)[keyof typeof TRAFFIC_SOURCE];

export const TRAFFIC_SOURCE_LABEL: Record<TrafficSource, string> = {
  munto:   "문토",
  frip:    "프립",
  naver:   "네이버",
  openchat: "오픈채팅",
  offline: "오프라인 로테이블",
  other:   "기타 링크",
  direct:  "직접 접속(링크 없음)",
};

/** 링크로 안내하는 경로(관리자 화면의 링크 목록). */
export const LINKED_SOURCES: TrafficSource[] = [TRAFFIC_SOURCE.MUNTO, TRAFFIC_SOURCE.FRIP, TRAFFIC_SOURCE.NAVER, TRAFFIC_SOURCE.OPENCHAT, TRAFFIC_SOURCE.OFFLINE];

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

/** 유입 경로 기간 선택(대시보드·유입 경로 화면 공통). 화면에 보이는 순서다. 기본은 DEFAULT_TRAFFIC_PERIOD(오늘, 맨 왼쪽). */
export const TRAFFIC_PERIODS = [
  { value: "today", label: "오늘",      from: "today", days: 0,    older: false },
  { value: "7",     label: "최근 7일",  from: "days",  days: 7,    older: false },
  { value: "30",    label: "최근 30일", from: "days",  days: 30,   older: true },
  { value: "month", label: "이번 달",   from: "month", days: 0,    older: true },
  { value: "all",   label: "전체",      from: "all",   days: 0,    older: true },
] as const;

export type TrafficPeriod = (typeof TRAFFIC_PERIODS)[number];

/** 주소에 ?days= 가 없을 때의 기간. 목록의 순서와 상관없다. */
export const DEFAULT_TRAFFIC_PERIOD: TrafficPeriod = TRAFFIC_PERIODS[0];

/** 주소의 ?days= 값을 기간으로. 모르는 값은 기본(오늘). */
export const parseTrafficPeriod = (raw: string | undefined): TrafficPeriod => TRAFFIC_PERIODS.find((p) => p.value === raw) ?? DEFAULT_TRAFFIC_PERIOD;

/** 기간 선택 링크의 쿼리. 기본(오늘)은 붙이지 않는다. */
export const periodQuery = (period: TrafficPeriod): string => (period.value === DEFAULT_TRAFFIC_PERIOD.value ? "" : `?days=${period.value}`);

/** 기간의 시작 시각. null = 전체. 오늘·이번 달은 한국 시간(UTC+9) 0시 기준, 최근 N일은 지금부터 N×24시간 전. */
export function periodSince(period: TrafficPeriod, now: Date = new Date()): Date | null {
  const kstOffset = 9 * 3_600_000;
  const kst       = new Date(now.getTime() + kstOffset);

  if (period.from === "all") {
    return null;
  }

  if (period.from === "days") {
    return new Date(now.getTime() - period.days * 86_400_000);
  }

  const startKst = period.from === "today" ? Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate()) : Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 1);

  return new Date(startKst - kstOffset);
}

/** 날짜별 추이 차트의 지표(차트 위 선택 버튼 순서). 판정 기준은 경로 카드와 같다: 방문자는 접속일, 가입·승인·결제는 가입일 기준. */
export const TRAFFIC_METRICS = [
  { value: "visitors", label: "방문자" },
  { value: "signups",  label: "가입" },
  { value: "approved", label: "승인" },
  { value: "paid",     label: "매칭권 결제" },
] as const;

export type TrafficMetric = (typeof TRAFFIC_METRICS)[number]["value"];

/** 날짜별·주별(90일 초과) 추이. data[지표][경로] = labels 와 같은 길이의 숫자 배열. */
export interface TrafficSeries {
  labels: string[];
  unit:   "day" | "week";
  data:   Record<TrafficMetric, Record<string, number[]>>;
}

/** 비율 문구. 나누는 수가 0이면 "-". 소수 첫째 자리까지. */
export const rateText = (part: number, whole: number): string => (whole === 0 ? "-" : `${Math.round((part / whole) * 1000) / 10}%`);

/** 경로 카드의 아이콘(Tabler 아이콘 이름). */
export const TRAFFIC_SOURCE_ICON: Record<TrafficSource, string> = {
  munto:   "users-group",
  frip:    "ticket",
  naver:   "letter-n",
  openchat: "brand-kakao-talk",
  offline: "map-pin",
  other:   "link",
  direct:  "world",
};

/** 대시보드 차트의 날짜 범위(?from=&to=, 한국 시간 날짜). 형식·순서·길이가 틀리면 오늘 하루. 끝 날짜는 오늘을 넘지 않는다. */
export const CHART_MAX_DAYS = 366;

/** 날짜 범위 빠른 선택 버튼(한국 시간). 대시보드 차트와 매출 화면이 같이 쓴다. today 는 날짜 입력의 최댓값. */
export interface RangePreset {
  label: string;
  from:  string;
  to:    string;
}

export function chartPresets(now: Date = new Date()): { today: string; list: RangePreset[] } {
  const kst   = new Date(now.getTime() + 9 * 3_600_000);
  const iso   = (d: Date): string => d.toISOString().slice(0, 10);
  const today = iso(kst);
  const ago   = (n: number): string => iso(new Date(kst.getTime() - n * 86_400_000));
  const first = `${today.slice(0, 8)}01`;
  const prev  = new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), 0)); // 지난달 마지막 날

  return {
    today,
    list: [
      { label: "오늘",      from: today,                        to: today },
      { label: "어제",      from: ago(1),                       to: ago(1) },
      { label: "최근 7일",  from: ago(6),                       to: today },
      { label: "최근 30일", from: ago(29),                      to: today },
      { label: "이번 달",   from: first,                        to: today },
      { label: "지난달",    from: `${iso(prev).slice(0, 8)}01`, to: iso(prev) },
    ],
  };
}

export function parseChartRange(fromRaw: string | undefined, toRaw: string | undefined, now: Date = new Date()): { from: string; to: string; since: Date; until: Date } {
  const kstOffset = 9 * 3_600_000;
  const today     = new Date(now.getTime() + kstOffset).toISOString().slice(0, 10);
  const valid     = (v: string | undefined): v is string => v !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

  let from = valid(fromRaw) ? fromRaw : today;
  let to   = valid(toRaw) ? toRaw : from;
  to       = to > today ? today : to;
  from     = from > to ? to : from;

  if ((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86_400_000 >= CHART_MAX_DAYS) {
    from = to;
  }

  const midnight = (d: string): Date => new Date(new Date(`${d}T00:00:00Z`).getTime() - kstOffset);

  return { from, to, since: midnight(from), until: new Date(midnight(to).getTime() + 86_400_000) };
}
