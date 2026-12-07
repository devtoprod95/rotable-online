import "server-only";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  INCOME_OPTIONS,
  type LevelOption,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  JOIN_MIN_HEIGHT,
  LIMITS,
  MBTI_OPTIONS,
  PREF_SMOKER_OPTIONS,
  PROFILE_TEXT_FIELDS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  type Gender,
  type PrefSmoker,
  joinBirthYearText,
  joinBirthYears,
  type ProfileTextKey,
} from "@/features/member/domain/member-options";

const isGender = (value: string): value is Gender => GENDER_OPTIONS.some((o) => o.value === value);
import { CONSENT_ITEMS, REQUIRED_CONSENT_KINDS, type ConsentKind } from "@/features/auth/domain/consents";
import { isDummyAccount } from "@/features/member/domain/dev-dummy";
import { normalizePhone } from "@/shared/lib/phone";
import { normalizeVisibility, type VisibilityKey } from "@/features/member/domain/profile-visibility";

export interface SignupInput {
  phone:             string;
  password:          string;
  name:              string;
  gender:            Gender;
  birthYear:         number;
  height:            number;
  job:               string;
  region:            string;
  regionDetail:      string;
  mbti:              string;
  isSmoker:          boolean;
  drinkFrequency:    string;
  religion:          string;
  hobbies:           string[];
  educationLevel:    number;
  assetLevel:        number;
  incomeLevel:       number;
  hasCar:            boolean;
  ownsHome:          boolean;
  publicFields:      VisibilityKey[]; // 소개 상대에게 공개할 항목(학력·연봉·자산·자차·자가). 빈 배열 = 모두 비공개
  personality:       string; // 소개 문항(PROFILE_TEXT_FIELDS)
  charm:             string;
  idealType:         string;
  prefBirthYearMin:  number | null; // null = 제한 없음(DB 기본값)
  prefBirthYearMax:  number | null;
  prefHeightMin:     number | null;
  prefHeightMax:     number | null;
  prefRegions:       string[];
  prefSmoker:        PrefSmoker;
  prefDrinkMax:      string | null;
  prefReligions:     string[];
  prefEducationMin:  number | null;
  prefEducationMax:  number | null;
  prefAssetMin:      number | null;
  prefAssetMax:      number | null;
  prefIncomeMin:     number | null;
  prefIncomeMax:     number | null;
  prefCarRequired:   boolean;
  prefHomeRequired:  boolean;
  consents:          ConsentKind[];
  facePhotos:        File[];
  stylePhotos:       File[];
  idPhotos:          File[]; // 신분증 사진(관리자 확인용)
  jobPhotos:         File[]; // 직업 증명 사진(명함·재직 증명 등, 관리자 확인용)
}

export type FieldErrors = Record<string, string>;

export type SignupResult =
  | { ok: true;  input: SignupInput }
  | { ok: false; errors: FieldErrors };

const text = (form: FormData, key: string): string => String(form.get(key) ?? "").trim();

function optionalInt(form: FormData, key: string): number | null {
  const raw = text(form, key);

  return raw === "" ? null : Number(raw);
}

/** 순서 있는 선택지(level) 하나. 목록에 없는 값이면 null. */
function level(form: FormData, key: string, options: LevelOption[]): number | null {
  const value = Number(text(form, key));

  return options.some((o) => o.level === value) ? value : null;
}

function files(form: FormData, key: string): File[] {
  return form.getAll(key).filter((v): v is File => v instanceof File && v.size > 0);
}

/** 선택 순서를 유지하면서 허용된 값만, 중복 없이 남긴다. */
function pickOrdered(form: FormData, key: string, allowed: readonly string[], errors: FieldErrors): string[] {
  const values = form.getAll(key).map(String);
  if (values.some((v) => !allowed.includes(v))) {
    errors[key] = "올바르지 않은 선택값입니다.";
  }

  return [...new Set(values.filter((v) => allowed.includes(v)))];
}

/** 가입 폼 검증. 계정(휴대폰·비밀번호)과 약관 동의까지 확인한다. */
export const validateSignup = (form: FormData, now: Date = new Date()): SignupResult => validateForm(form, true, now);

/** 승인 거절된 회원이 처음부터 다시 등록하는 폼 검증. 계정·약관은 이미 있으므로 건너뛰고 프로필·선호 조건·사진만 확인한다. */
export type ReapplyInput = Omit<SignupInput, "phone" | "password" | "consents">;

export type ReapplyResult =
  | { ok: true;  input: ReapplyInput }
  | { ok: false; errors: FieldErrors };

export function validateReapply(form: FormData, now: Date = new Date()): ReapplyResult {
  const result = validateForm(form, false, now);
  if (!result.ok) {
    return result;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { phone, password, consents, ...input } = result.input;

  return { ok: true, input };
}

/** 선호 조건 입력(가입·재등록·내 정보의 선호 조건 수정이 같이 쓴다). 틀린 항목은 errors 에 담고, "제한 없음"은 null 로 돌려준다. */
export interface ParsedPreferences {
  prefBirthYearMin: number | null; // null = 제한 없음(DB 기본값)
  prefBirthYearMax: number | null;
  prefHeightMin:    number | null;
  prefHeightMax:    number | null;
  prefRegions:      string[];
  prefSmoker:       PrefSmoker;
  prefDrinkMax:     string | null;
  prefReligions:    string[];
  prefEducationMin: number | null;
  prefEducationMax: number | null;
  prefAssetMin:     number | null;
  prefAssetMax:     number | null;
  prefIncomeMin:    number | null;
  prefIncomeMax:    number | null;
  prefCarRequired:  boolean;
  prefHomeRequired: boolean;
}

function parsePreferences(form: FormData, errors: FieldErrors, year: number): ParsedPreferences {
  const prefAgeMin    = optionalInt(form, "prefAgeMin");
  const prefAgeMax    = optionalInt(form, "prefAgeMax");
  const prefHeightMin = optionalInt(form, "prefHeightMin");
  const prefHeightMax = optionalInt(form, "prefHeightMax");

  for (const [key, value, min, max] of [
    ["prefAgeMin",    prefAgeMin,    LIMITS.ADULT_AGE,  99],
    ["prefAgeMax",    prefAgeMax,    LIMITS.ADULT_AGE,  99],
    ["prefHeightMin", prefHeightMin, LIMITS.HEIGHT_MIN, LIMITS.HEIGHT_MAX],
    ["prefHeightMax", prefHeightMax, LIMITS.HEIGHT_MIN, LIMITS.HEIGHT_MAX],
  ] as const) {
    if (value !== null && (!Number.isInteger(value) || value < min || value > max)) {
      errors[key] = "범위를 확인해 주세요.";
    }
  }
  if (prefAgeMin !== null && prefAgeMax !== null && prefAgeMin > prefAgeMax) {
    errors.prefAgeMin = "선호 나이 범위를 다시 확인해 주세요.";
  }
  if (prefHeightMin !== null && prefHeightMax !== null && prefHeightMin > prefHeightMax) {
    errors.prefHeightMin = "선호 키 범위를 다시 확인해 주세요.";
  }

  // 선호 나이는 출생연도 범위로 바꿔 저장한다(나이 = 올해 - 출생연도). 최대 나이 -> 출생연도 하한, 최소 나이 -> 상한.
  const prefBirthYearMin = prefAgeMax === null ? null : year - prefAgeMax;
  const prefBirthYearMax = prefAgeMin === null ? null : year - prefAgeMin;

  const levelRanges = [
    ["prefEducation", EDUCATION_OPTIONS, "선호 학력"],
    ["prefAsset",     ASSET_OPTIONS,     "선호 자산 규모"],
    ["prefIncome",    INCOME_OPTIONS,    "선호 연봉"],
  ] as const;
  const prefLevels: Record<string, [number | null, number | null]> = {};
  for (const [key, options, label] of levelRanges) {
    const min = text(form, `${key}Min`) === "" ? null : level(form, `${key}Min`, options);
    const max = text(form, `${key}Max`) === "" ? null : level(form, `${key}Max`, options);
    if ((text(form, `${key}Min`) !== "" && min === null) || (text(form, `${key}Max`) !== "" && max === null)) {
      errors[`${key}Min`] = `${label}를 다시 선택해 주세요.`;
    } else if (min !== null && max !== null && min > max) {
      errors[`${key}Min`] = `${label} 범위를 다시 확인해 주세요.`;
    }
    prefLevels[key] = [min, max];
  }

  const prefCarRequired  = text(form, "prefCar") === "required";
  const prefHomeRequired = text(form, "prefHome") === "required";

  const prefRegions   = pickOrdered(form, "prefRegions", REGION_OPTIONS, errors);
  const prefReligions = pickOrdered(form, "prefReligions", RELIGION_OPTIONS, errors);

  const prefSmoker = text(form, "prefSmoker") || "any";
  if (!PREF_SMOKER_OPTIONS.some((o) => o.value === prefSmoker)) {
    errors.prefSmoker = "올바르지 않은 선택값입니다.";
  }

  const prefDrinkMax = text(form, "prefDrinkMax");
  if (prefDrinkMax !== "" && !(DRINK_FREQUENCY_OPTIONS as readonly string[]).includes(prefDrinkMax)) {
    errors.prefDrinkMax = "올바르지 않은 선택값입니다.";
  }

  return {
    prefBirthYearMin,
    prefBirthYearMax,
    prefHeightMin,
    prefHeightMax,
    prefRegions,
    prefSmoker:       prefSmoker as PrefSmoker,
    prefDrinkMax:     prefDrinkMax || null,
    prefReligions,
    prefEducationMin: prefLevels.prefEducation[0],
    prefEducationMax: prefLevels.prefEducation[1],
    prefAssetMin:     prefLevels.prefAsset[0],
    prefAssetMax:     prefLevels.prefAsset[1],
    prefIncomeMin:    prefLevels.prefIncome[0],
    prefIncomeMax:    prefLevels.prefIncome[1],
    prefCarRequired,
    prefHomeRequired,
  };
}

/** 내 정보에서 선호 조건만 고칠 때의 검증. */
export function validatePreferenceEdit(form: FormData, now: Date = new Date()): { ok: true; prefs: ParsedPreferences } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const prefs               = parsePreferences(form, errors, now.getFullYear());

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, prefs };
}

function validateForm(form: FormData, account: boolean, now: Date): SignupResult {
  const errors: FieldErrors = {};
  const year                = now.getFullYear();

  const phone    = account ? normalizePhone(text(form, "phone")) : "";
  const password = account ? String(form.get("password") ?? "") : "";
  if (account && phone === null) {
    errors.phone = "휴대폰 번호를 올바르게 입력해 주세요.";
  }
  // 개발 환경의 고정 테스트 계정만 비밀번호 규칙을 건너뛴다. (운영에서는 항상 규칙 적용)
  if (account && !isDummyAccount(phone, password) && (password.length < LIMITS.PASSWORD_MIN || password.length > LIMITS.PASSWORD_MAX
    || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
    errors.password = `비밀번호는 영문과 숫자를 포함해 ${LIMITS.PASSWORD_MIN}자 이상이어야 합니다.`;
  }
  if (account && password !== String(form.get("passwordConfirm") ?? "")) {
    errors.passwordConfirm = "비밀번호가 서로 달라요. 다시 확인해 주세요.";
  }

  const name = text(form, "name");
  if (name === "" || name.length > LIMITS.NAME_MAX) {
    errors.name = "성함을 입력해 주세요.";
  }

  const gender = text(form, "gender");
  if (!GENDER_OPTIONS.some((o) => o.value === gender)) {
    errors.gender = "성별을 선택해 주세요.";
  }

  const birthYear = Number(text(form, "birthYear"));
  if (!Number.isInteger(birthYear) || birthYear < LIMITS.MIN_BIRTH_YEAR) {
    errors.birthYear = "출생연도를 올바르게 입력해 주세요.";
  } else if (birthYear > year - LIMITS.ADULT_AGE) {
    errors.birthYear = `만 ${LIMITS.ADULT_AGE}세 이상만 가입할 수 있습니다.`;
  } else if (isGender(gender)) {
    // 가입 조건(JOIN_AGE): 성별마다 받는 출생연도가 다르고 해마다 1년씩 밀린다.
    const range = joinBirthYears(gender, year);
    if (birthYear < range.from || birthYear > range.to) {
      errors.birthYear = `${GENDER_OPTIONS.find((o) => o.value === gender)?.label}는 ${joinBirthYearText(gender, year)}만 가입할 수 있습니다.`;
    }
  }

  const height    = Number(text(form, "height"));
  const minHeight = isGender(gender) ? (JOIN_MIN_HEIGHT[gender] ?? LIMITS.HEIGHT_MIN) : LIMITS.HEIGHT_MIN;
  if (!Number.isInteger(height) || height < LIMITS.HEIGHT_MIN || height > LIMITS.HEIGHT_MAX) {
    errors.height = `키는 ${LIMITS.HEIGHT_MIN}~${LIMITS.HEIGHT_MAX}cm 로 입력해 주세요.`;
  } else if (height < minHeight) {
    errors.height = `${GENDER_OPTIONS.find((o) => o.value === gender)?.label}는 키 ${minHeight}cm 이상만 가입할 수 있습니다.`;
  }

  const job = text(form, "job");
  if (job === "" || job.length > LIMITS.JOB_MAX) {
    errors.job = "직업을 입력해 주세요.";
  }

  const region = text(form, "region");
  if (!(REGION_OPTIONS as readonly string[]).includes(region)) {
    errors.region = "시·도를 선택해 주세요.";
  }

  const regionDetail = text(form, "regionDetail");
  if (regionDetail === "" || regionDetail.length > LIMITS.REGION_DETAIL_MAX) {
    errors.regionDetail = "구·동을 입력해 주세요. 예) 강남구";
  }

  const mbti = text(form, "mbti");
  if (!(MBTI_OPTIONS as readonly string[]).includes(mbti)) {
    errors.mbti = "MBTI 를 선택해 주세요.";
  }

  const smoker = text(form, "isSmoker");
  if (smoker !== "yes" && smoker !== "no") {
    errors.isSmoker = "흡연 여부를 선택해 주세요.";
  }

  const drinkFrequency = text(form, "drinkFrequency");
  if (!(DRINK_FREQUENCY_OPTIONS as readonly string[]).includes(drinkFrequency)) {
    errors.drinkFrequency = "음주 빈도를 선택해 주세요.";
  }

  const religion = text(form, "religion");
  if (!(RELIGION_OPTIONS as readonly string[]).includes(religion)) {
    errors.religion = "종교를 선택해 주세요.";
  }

  const hobbies = pickOrdered(form, "hobbies", HOBBY_OPTIONS, errors);
  if (hobbies.length < 1 || hobbies.length > LIMITS.HOBBY_MAX_COUNT) {
    errors.hobbies = `취미를 1~${LIMITS.HOBBY_MAX_COUNT}개 선택해 주세요.`;
  }

  const educationLevel = level(form, "educationLevel", EDUCATION_OPTIONS);
  const assetLevel     = level(form, "assetLevel", ASSET_OPTIONS);
  const incomeLevel    = level(form, "incomeLevel", INCOME_OPTIONS);
  if (educationLevel === null) {
    errors.educationLevel = "학력을 선택해 주세요.";
  }
  if (assetLevel === null) {
    errors.assetLevel = "자산 규모를 선택해 주세요.";
  }
  if (incomeLevel === null) {
    errors.incomeLevel = "연봉을 선택해 주세요.";
  }

  const hasCar   = text(form, "hasCar");
  const ownsHome = text(form, "ownsHome");
  if (hasCar !== "yes" && hasCar !== "no") {
    errors.hasCar = "자차 여부를 선택해 주세요.";
  }
  if (ownsHome !== "yes" && ownsHome !== "no") {
    errors.ownsHome = "자가 여부를 선택해 주세요.";
  }

  // 소개 세 문항(PROFILE_TEXT_FIELDS). 모두 LIMITS.TEXT_MIN~TEXT_MAX 자.
  const texts = Object.fromEntries(PROFILE_TEXT_FIELDS.map((f) => [f.key, text(form, f.key)])) as Record<ProfileTextKey, string>;
  for (const field of PROFILE_TEXT_FIELDS) {
    if (texts[field.key].length < LIMITS.TEXT_MIN || texts[field.key].length > LIMITS.TEXT_MAX) {
      errors[field.key] = `"${field.label}"을 ${LIMITS.TEXT_MIN}자 이상 입력해 주세요.`;
    }
  }

  const prefs = parsePreferences(form, errors, year);

  const consents = account ? (pickOrdered(form, "consents", CONSENT_ITEMS.map((c) => c.kind), errors) as ConsentKind[]) : [];
  if (account && REQUIRED_CONSENT_KINDS.some((kind) => !consents.includes(kind))) {
    errors.consents = "필수 항목에 모두 동의해 주세요.";
  }

  const facePhotos  = files(form, "facePhotos");
  const stylePhotos = files(form, "stylePhotos");
  const idPhotos    = files(form, "idPhotos");
  const jobPhotos   = files(form, "jobPhotos");
  if (facePhotos.length !== LIMITS.FACE_PHOTO_COUNT) {
    errors.facePhotos = `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장이 필요합니다.`;
  }
  if (stylePhotos.length < LIMITS.STYLE_PHOTO_MIN || stylePhotos.length > LIMITS.STYLE_PHOTO_MAX) {
    errors.stylePhotos = `스타일 사진은 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장이 필요합니다.`;
  }
  if (idPhotos.length !== LIMITS.ID_PHOTO_COUNT) {
    errors.idPhotos = `신분증 사진 ${LIMITS.ID_PHOTO_COUNT}장이 필요합니다.`;
  }
  if (jobPhotos.length !== LIMITS.JOB_PHOTO_COUNT) {
    errors.jobPhotos = `직업 증명 사진 ${LIMITS.JOB_PHOTO_COUNT}장이 필요합니다.`;
  }
  if ([...facePhotos, ...stylePhotos, ...idPhotos, ...jobPhotos].some((f) => f.size > LIMITS.PHOTO_MAX_BYTES)) {
    errors.photos = "사진은 한 장당 5MB 이하여야 합니다.";
  }

  if (Object.keys(errors).length > 0 || phone === null
    || educationLevel === null || assetLevel === null || incomeLevel === null) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    input: {
      phone,
      password,
      name,
      gender:           gender as Gender,
      birthYear,
      height,
      job,
      region,
      regionDetail,
      mbti,
      isSmoker:         smoker === "yes",
      drinkFrequency,
      religion,
      hobbies,
      educationLevel,
      assetLevel,
      incomeLevel,
      hasCar:           hasCar === "yes",
      ownsHome:         ownsHome === "yes",
      publicFields:     normalizeVisibility(form.getAll("publicFields").map(String)),
      personality:      texts.personality,
      charm:            texts.charm,
      idealType:        texts.idealType,
      ...prefs,
      consents,
      facePhotos,
      stylePhotos,
      idPhotos,
      jobPhotos,
    },
  };
}
