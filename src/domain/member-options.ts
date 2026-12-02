/**
 * 회원 가입 정보의 선택지와 제한값. 가입 폼(클라이언트)과 서버 검증이 같은 정의를 쓴다.
 * 선택지 원본: rotable app/Models/Member.php (주량·종교·우선순위 항목).
 */

export const GENDER = {
  MALE:   "M",
  FEMALE: "F",
} as const;

export type Gender = (typeof GENDER)[keyof typeof GENDER];

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: GENDER.MALE,   label: "남자" },
  { value: GENDER.FEMALE, label: "여자" },
];

export const REGION_OPTIONS = [
  "서울", "경기", "인천", "부산", "대구", "대전", "광주", "울산", "세종",
  "강원", "충북", "충남", "전북", "전남", "경북", "경남", "제주",
] as const;

export const MBTI_OPTIONS = [
  "ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ",
] as const;

export const DRINK_FREQUENCY_OPTIONS = [
  "마시지 않아요", "한 달에 1~2번", "주 1번", "주 2~3번", "거의 매일",
] as const;

export const RELIGION_OPTIONS = ["무교", "기독교", "천주교", "불교", "기타"] as const;

/**
 * 우선순위 항목. 회원이 고른 순서가 우선순위(앞이 높음)다. 아무것도 고르지 않으면 상관없음.
 * rotable 의 '상관없음' 항목은 "선택 안 함"으로 대체한다.
 */
export const OUTER_PREFERENCE_OPTIONS = ["얼굴", "몸매", "스타일", "키"] as const;

export const INNER_PREFERENCE_OPTIONS = [
  "성격", "가치관", "유머 감각", "배려심", "대화 코드", "생활 습관", "성실함", "경제관념",
] as const;

export const PREF_SMOKER = {
  ANY:        "any",
  NON_SMOKER: "non_smoker",
} as const;

export type PrefSmoker = (typeof PREF_SMOKER)[keyof typeof PREF_SMOKER];

export const PREF_SMOKER_OPTIONS: { value: PrefSmoker; label: string }[] = [
  { value: PREF_SMOKER.ANY,        label: "상관없어요" },
  { value: PREF_SMOKER.NON_SMOKER, label: "비흡연자만" },
];

/** 회원 계정 상태 (member_accounts.status) */
export const MEMBER_STATUS = {
  PENDING:   "pending",   // 심사대기
  ACTIVE:    "active",    // 소개 대상
  SUSPENDED: "suspended", // 정지
} as const;

export type MemberStatus = (typeof MEMBER_STATUS)[keyof typeof MEMBER_STATUS];

export const PHOTO_KIND = {
  FACE:  "face",
  STYLE: "style",
} as const;

export type PhotoKind = (typeof PHOTO_KIND)[keyof typeof PHOTO_KIND];

export const LIMITS = {
  ADULT_AGE:         19,      // 가입 가능 최소 나이(연 나이 기준)
  MIN_BIRTH_YEAR:    1950,
  HEIGHT_MIN:        140,
  HEIGHT_MAX:        220,
  NAME_MAX:          30,
  JOB_MAX:           50,
  HOBBY_MAX:         200,
  TEXT_MIN:          10,      // 자기소개·이상형 최소 글자 수
  TEXT_MAX:          1000,
  PASSWORD_MIN:      8,
  PASSWORD_MAX:      64,
  FACE_PHOTO_COUNT:  2,
  STYLE_PHOTO_MIN:   2,
  STYLE_PHOTO_MAX:   4,
  PHOTO_MAX_BYTES:   5 * 1024 * 1024,
} as const;
