/**
 * 회원 가입 정보의 선택지와 제한값. 가입 폼(클라이언트)과 서버 검증이 같은 정의를 쓴다.
 * 선택지 원본: rotable app/Models/Member.php (주량·종교 항목).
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

/** 거주 지역(시·도). 가입 조건상 서울·경기·인천 거주자만 받으므로 가입·회원 정보·선호 지역·관리자 필터가 모두 이 세 곳만 쓴다. */
export const REGION_OPTIONS = ["서울", "경기", "인천"] as const;

export const MBTI_OPTIONS = [
  "ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ",
] as const;

export const DRINK_FREQUENCY_OPTIONS = [
  "마시지 않아요", "한 달에 1~2번", "주 1번", "주 2~3번", "거의 매일",
] as const;

export const RELIGION_OPTIONS = ["무교", "기독교", "천주교", "불교", "기타"] as const;

export const HOBBY_OPTIONS = [
  "영화·드라마", "독서", "음악 감상", "공연·전시", "맛집 탐방", "카페", "요리", "운동·헬스",
  "러닝", "등산", "여행", "캠핑", "골프", "게임", "사진", "반려동물", "와인·술", "댄스",
] as const;

/**
 * 순서가 있는 선택지(학력·자산·연봉). DB 에는 level(숫자)만 저장하고 표시 이름은 여기서만 정한다.
 * 선호 조건은 level 범위(min~max)로 저장해 BETWEEN 으로 판정한다. 범위 전체가 기본값(= 상관없음)이다.
 * 선택지를 늘리면 DB CHECK·DEFAULT 도 함께 바꾸는 마이그레이션이 필요하다.
 */
export interface LevelOption {
  level: number;
  label: string;
}

export const EDUCATION_OPTIONS: LevelOption[] = [
  { level: 1, label: "고등학교 졸업" },
  { level: 2, label: "전문대 졸업" },
  { level: 3, label: "대학교 졸업" },
  { level: 4, label: "대학원 졸업" },
];

export const ASSET_OPTIONS: LevelOption[] = [
  { level: 1, label: "5천만 원 미만" },
  { level: 2, label: "5천만~1억 원" },
  { level: 3, label: "1억~3억 원" },
  { level: 4, label: "3억~5억 원" },
  { level: 5, label: "5억 원 이상" },
];

export const INCOME_OPTIONS: LevelOption[] = [
  { level: 1, label: "3천만 원 미만" },
  { level: 2, label: "3천~5천만 원" },
  { level: 3, label: "5천~7천만 원" },
  { level: 4, label: "7천만~1억 원" },
  { level: 5, label: "1억 원 이상" },
];

export const levelLabel = (options: LevelOption[], level: number): string =>
  options.find((o) => o.level === level)?.label ?? "";

/** 자차·자가: 본인은 있음/없음, 선호는 상관없음/있는 분만. */
export const HAS_OPTIONS = [
  { value: "yes", label: "있어요" },
  { value: "no",  label: "없어요" },
] as const;

export const PREF_REQUIRED_OPTIONS = [
  { value: "any",      label: "상관없어요" },
  { value: "required", label: "있는 분만" },
] as const;

/**
 * 상대에게 바라는 조건 중 매칭 로직이 그대로 판정할 수 있는 항목들. (판정은 member_profiles 의 pref_* 컬럼)
 * - 나이: 화면에서는 나이(올해 - 출생연도)로 고르고, 저장은 출생연도 범위(pref_birth_year_min~max)로 한다.
 *         상대의 birth_year 가 그 범위 안인가. 제한 없음은 DB 기본값(1900~2100). 변환은 서버 검증(validateSignup) 한 곳에서 한다.
 * - 키: 상대의 키가 pref_height_min~pref_height_max 안인가. 제한 없음은 DB 기본값(100~250).
 * - 지역: 상대의 시·도(region)가 pref_regions 안인가. 구·동(region_detail)은 매칭에 쓰지 않는다. 빈 배열은 상관없음.
 * - 흡연: pref_smoker 가 non_smoker 면 상대가 비흡연자인가.
 * - 음주: 상대의 음주 빈도가 pref_drink_max 이하인가. 상관없음은 DB 기본값('거의 매일').
 * - 종교: 상대의 종교가 pref_religions 안인가. 빈 배열은 상관없음.
 * - 학력·자산·연봉: 상대의 level 이 pref_*_min~max 안인가. 제한 없음은 선택지 전체 범위(DB 기본값).
 * - 자차·자가: pref_car_required / pref_home_required 가 true 면 상대가 있음(has_car / owns_home)인가.
 */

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
  REJECTED:  "rejected",  // 승인 거절(사유 reject_reason 을 회원도 본다)
  SUSPENDED: "suspended", // 정지
  WITHDRAWN: "withdrawn", // 탈퇴(개인정보는 지우고, 다른 회원에게 보이는 소개 기록에는 "탈퇴 회원"으로 보인다)
} as const;

export type MemberStatus = (typeof MEMBER_STATUS)[keyof typeof MEMBER_STATUS];

/** 상태의 화면 표시 이름. 관리자·회원 화면이 같은 이름을 쓴다. */
export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  [MEMBER_STATUS.PENDING]:   "심사 대기",
  [MEMBER_STATUS.ACTIVE]:    "승인 완료",
  [MEMBER_STATUS.REJECTED]:  "승인 거절",
  [MEMBER_STATUS.SUSPENDED]: "정지",
  [MEMBER_STATUS.WITHDRAWN]: "탈퇴",
};

/** 탈퇴한 회원을 다른 회원·관리자 화면에 보여 줄 때의 이름(프로필이 지워져 이름이 없다). */
export const WITHDRAWN_NAME = "탈퇴 회원";

/** 탈퇴 회원 분리 보관 기간(년). 전자상거래법의 대금 결제·공급 기록 보관 기간(5년). 지나면 member_withdrawals 의 이름·연락처를 지운다(purge-withdrawn-members). */
export const WITHDRAWAL_KEEP_YEARS = 5;

/** 분리 보관 기한(탈퇴 시각 + WITHDRAWAL_KEEP_YEARS). 저장하지 않고 계산한다. */
export function withdrawalKeepUntil(withdrawnAt: Date): Date {
  const until = new Date(withdrawnAt);
  until.setFullYear(until.getFullYear() + WITHDRAWAL_KEEP_YEARS);

  return until;
}

/**
 * 목록 일괄 상태 변경: 바꿀 상태 → 그 상태로 바꿀 수 있는 현재 상태. 여기에 없는 회원은 건너뛴다.
 * 승인 완료로 바꾸면 심사 대기는 승인(선호 조건은 기본 1개)이고, 승인 거절·정지는 복구다. 탈퇴는 회원 본인만 할 수 있어 바꾸지 않는다.
 */
export const BULK_STATUS_FROM: Partial<Record<MemberStatus, MemberStatus[]>> = {
  [MEMBER_STATUS.ACTIVE]:    [MEMBER_STATUS.PENDING, MEMBER_STATUS.REJECTED, MEMBER_STATUS.SUSPENDED],
  [MEMBER_STATUS.REJECTED]:  [MEMBER_STATUS.PENDING],
  [MEMBER_STATUS.SUSPENDED]: [MEMBER_STATUS.ACTIVE],
  [MEMBER_STATUS.PENDING]:   [MEMBER_STATUS.REJECTED],
};

/** 상태 변경 창과 서버 응답에서 같은 변경 조건을 안내한다. */
export function bulkStatusRule(target: MemberStatus): string {
  const from = (BULK_STATUS_FROM[target] ?? []).map((s) => MEMBER_STATUS_LABEL[s]).join(" · ");

  return target === MEMBER_STATUS.SUSPENDED
    ? `‘${from}’ 회원만 정지할 수 있어요.`
    : `‘${from}’ 회원만 ‘${MEMBER_STATUS_LABEL[target]}’로 변경할 수 있어요.`;
}

/** 일괄 상태 변경에서 사유를 적어야 하는 상태(회원도 사유를 본다). */
export const STATUS_NEEDS_REASON: readonly MemberStatus[] = [MEMBER_STATUS.REJECTED, MEMBER_STATUS.SUSPENDED];

/** 활동 회원으로 세는 상태(탈퇴·정지 제외). 관리자 대시보드의 "활동 회원"과 홍보 피드 현황이 같이 쓴다. */
export const ACTIVE_MEMBER_STATUSES: readonly MemberStatus[] = [MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE, MEMBER_STATUS.REJECTED];

/** 운영 화면에서 고를 수 있는 상태(탈퇴는 회원 본인만 할 수 있어 목록 필터·더미 생성에서 뺀다). */
export const SELECTABLE_MEMBER_STATUSES = Object.values(MEMBER_STATUS).filter((s) => s !== MEMBER_STATUS.WITHDRAWN);

export const PHOTO_KIND = {
  FACE:  "face",
  STYLE: "style",
  ID:    "id",  // 신분증(관리자 확인용)
  JOB:   "job", // 직업 증명(명함·재직 증명 등, 관리자 확인용)
} as const;

export type PhotoKind = (typeof PHOTO_KIND)[keyof typeof PHOTO_KIND];

/** 사진 종류의 화면 표시 이름. */
export const PHOTO_KIND_LABEL: Record<PhotoKind, string> = {
  [PHOTO_KIND.FACE]:  "얼굴 사진",
  [PHOTO_KIND.STYLE]: "스타일 사진",
  [PHOTO_KIND.ID]:    "신분증",
  [PHOTO_KIND.JOB]:   "직업 증명",
};

export const LIMITS = {
  ADULT_AGE:         20,      // 가입 가능 최소 나이(한국식 나이 기준. 출생연도로는 올해 - 19 이하)
  MIN_BIRTH_YEAR:    1950,
  HEIGHT_MIN:        140,
  HEIGHT_MAX:        220,
  NAME_MAX:          30,
  JOB_MAX:           50,
  HOBBY_MAX_COUNT:   5,       // 취미 선택 개수(1~5)
  REGION_DETAIL_MAX: 50,
  PHONE_MAX:         11,
  PREF_AGE_MIN:      20,      // 선호 나이 슬라이더 범위(한국식 나이). 끝값은 '제한 없음'을 뜻한다.
  PREF_AGE_MAX:      61,
  PREF_HEIGHT_MIN:   150,     // 선호 키 슬라이더 범위. 끝값은 '제한 없음'을 뜻한다.
  PREF_HEIGHT_MAX:   190,
  TEXT_MIN:          10,      // 소개 문항(PROFILE_TEXT_FIELDS) 최소 글자 수
  TEXT_MAX:          1000,
  PASSWORD_MIN:      8,
  PASSWORD_MAX:      64,
  FACE_PHOTO_COUNT:  2,
  STYLE_PHOTO_MIN:   2,
  STYLE_PHOTO_MAX:   4,
  ID_PHOTO_COUNT:    1,
  JOB_PHOTO_COUNT:   1,
  PHOTO_MAX_BYTES:   1024 * 1024, // 사진 한 장 상한(1MB). 브라우저가 이 아래로 줄여 보내고(resize-image.ts), 서버가 다시 확인한다
} as const;
/**
 * 가입 조건. 단일 저장소: 가입 화면·가입 API·랜딩 FAQ·판매 플랫폼 상세페이지가 같이 쓴다.
 * 나이는 한국식 나이(올해 - 출생연도 + 1)로 고정해 두고, 받는 출생연도는 해마다 1년씩 밀린다(예: 2026년 남성 1983~2002년생 → 2027년 1984~2003년생).
 * 미혼(결혼 경험 없음)만 받는다. 저장하는 값이 없어 가입 동의 항목(consents.ts 의 single)으로 확인받는다.
 */
export const JOIN_AGE: Record<Gender, { min: number; max: number }> = {
  M: { min: 25, max: 44 }, // 2026년 기준 1983~2002년생
  F: { min: 23, max: 42 }, // 2026년 기준 1985~2004년생
};

/** 성별별 최소 키(cm). 없는 성별은 제한 없음(LIMITS.HEIGHT_MIN). */
export const JOIN_MIN_HEIGHT: Partial<Record<Gender, number>> = { M: 171 };

/** 올해 가입할 수 있는 출생연도 범위(from = 가장 이른 해, to = 가장 늦은 해). */
export const joinBirthYears = (gender: Gender, year: number): { from: number; to: number } => ({ from: birthYearOfKoreanAge(year, JOIN_AGE[gender].max), to: birthYearOfKoreanAge(year, JOIN_AGE[gender].min) });

/**
 * 서비스의 나이는 모두 한국식 나이(올해 - 출생연도 + 1)다. 나이와 출생연도를 바꾸는 곳은 모두 이 두 함수를 쓴다.
 * 가입 조건(JOIN_AGE·ADULT_AGE)·판매 플랫폼 상세페이지도 같다.
 */
export const koreanAge = (year: number, birthYear: number): number => year - birthYear + 1;

export const birthYearOfKoreanAge = (year: number, age: number): number => year - age + 1;

/** 슬라이더 범위 [최소, 최대]. 양 끝은 "제한 없음"이다. */
export type SliderRange = [number, number];

/**
 * 선호 나이·키 슬라이더의 범위. 상대(반대 성별)의 가입 조건(JOIN_AGE·JOIN_MIN_HEIGHT)에 맞춘다:
 * 그 밖의 값은 가입할 수 없어 고를 필요가 없다(예: 여자 회원이 보는 남자 키는 171cm 부터). 성별을 모르면 LIMITS 의 기본 범위.
 */
export function prefSliderRanges(myGender: string | null | undefined): { age: SliderRange; height: SliderRange } {
  const target = myGender === GENDER.MALE ? GENDER.FEMALE : myGender === GENDER.FEMALE ? GENDER.MALE : null;
  if (target === null) {
    return { age: [LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX], height: [LIMITS.PREF_HEIGHT_MIN, LIMITS.PREF_HEIGHT_MAX] };
  }

  return {
    age:    [JOIN_AGE[target].min, JOIN_AGE[target].max],
    height: [Math.max(LIMITS.PREF_HEIGHT_MIN, JOIN_MIN_HEIGHT[target] ?? LIMITS.PREF_HEIGHT_MIN), LIMITS.PREF_HEIGHT_MAX],
  };
}

/** 값을 범위 안으로. 기존 값이 이전 범위 전체(제한 없음)였으면 새 범위 전체로 둔다. */
export function fitSliderRange(value: SliderRange, to: SliderRange, from?: SliderRange): SliderRange {
  if (from !== undefined && value[0] <= from[0] && value[1] >= from[1]) {
    return to;
  }
  const fit = (n: number): number => Math.max(to[0], Math.min(to[1], n));

  return [fit(value[0]), fit(value[1])];
}

/** "24~43세"(연 나이). 해가 바뀌어도 그대로라, 빌드 때 고정되는 화면(랜딩)은 이 문구를 쓴다. */
export const joinAgeText = (gender: Gender): string => `${JOIN_AGE[gender].min}~${JOIN_AGE[gender].max}세`;

/** "1983~2002년생" */
export const joinBirthYearText = (gender: Gender, year: number): string => {
  const { from, to } = joinBirthYears(gender, year);

  return `${from}~${to}년생`;
};

/**
 * "나를 소개해 주세요" 세 문항. 단일 저장소: 가입·재심사·회원 정보 수정·관리자 상세·소개 화면·상세페이지 예시가 이 순서와 이름을 같이 쓴다.
 * key 는 member_profiles 의 컬럼(personality, charm, ideal_type)과 같은 이름의 필드다. 각 문항은 LIMITS.TEXT_MIN~TEXT_MAX 자.
 */
export const PROFILE_TEXT_FIELDS = [
  {
    key:         "personality",
    label:       "저의 성격 및 연애관은",
    short:       "성격·연애관",
    hint:        "평소 성격과 연애할 때의 모습, 연애에서 소중히 여기는 것을 적어 주세요.",
    placeholder: "예) 처음엔 조용하지만 친해지면 장난도 잘 치는 편이에요. 연애할 때는 작은 약속을 잘 지키고, 하루 있었던 일을 나누는 시간을 소중히 여겨요.",
    rows:        5,
  },
  {
    key:         "charm",
    label:       "저의 매력포인트는",
    short:       "매력포인트",
    hint:        "주변에서 자주 듣는 말이나 스스로 생각하는 장점을 적어 주세요.",
    placeholder: "예) 친구들은 저를 '잘 들어주는 사람'이라고 해요. 웃음이 많고, 맛있는 빵집을 찾아내는 데 자신 있어요.",
    rows:        4,
  },
  {
    key:         "idealType",
    label:       "제가 만나고 싶은 분은",
    short:       "만나고 싶은 분",
    hint:        "조건보다 함께하고 싶은 모습을 적으면 좋아요.",
    placeholder: "예) 대화가 잘 통하고, 서로의 일을 응원해 줄 수 있는 분이면 좋겠어요.",
    rows:        4,
  },
] as const;

export type ProfileTextKey = (typeof PROFILE_TEXT_FIELDS)[number]["key"];

export const PROFILE_TEXT_LABEL = Object.fromEntries(PROFILE_TEXT_FIELDS.map((f) => [f.key, f.label])) as Record<ProfileTextKey, string>;


/**
 * 회원이 가진 선호 조건 개수의 범위. 소개권과 관계없이 영구적으로 쓴다. 개수는 저장하지 않고 계산한다: DEFAULT + 선호 조건 추가 지급(payment_purchases kind=pick)의 수량 합계, 최대 MAX.
 * 더 갖고 싶으면 따로 결제(1개당 payment_settings.pref_pick_price 원)하고, 운영진이 지급 → 선호 조건에서 추가 개수와 받은 금액을 넣는다. 조건 항목은 11가지(나이~자가).
 * 개수의 원본은 이 상수(DEFAULT)와 지급 기록이다. 지급 한 번에 줄 수 있는 개수는 MAX - DEFAULT(DB CHECK 5)까지다.
 */
export const PREF_PICK_LIMIT = {
  MIN:     1,
  MAX:     6,
  DEFAULT: 1, // 처음 가진 개수(지급이 없을 때)
} as const;

export const AUTO_SUSPEND_HINT = "받은 소개·매칭 희망 무응답, 매칭권 미구매, 선호 조건 미저장으로 자동 정지되지 않아요. 기한이 지난 소개와 매칭은 종료되고, 운영진은 직접 정지할 수 있어요.";
