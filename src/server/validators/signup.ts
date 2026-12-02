import "server-only";
import {
  DRINK_FREQUENCY_OPTIONS,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  LIMITS,
  MBTI_OPTIONS,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  type Gender,
  type PrefSmoker,
} from "@/domain/member-options";
import { isDummyAccount } from "@/domain/dev-dummy";
import { normalizePhone } from "@/domain/phone";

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
  intro:             string;
  idealType:         string;
  prefAgeMin:        number | null;
  prefAgeMax:        number | null;
  prefHeightMin:     number | null;
  prefHeightMax:     number | null;
  prefRegions:       string[];
  prefSmoker:        PrefSmoker;
  prefDrinkMax:      string | null;
  prefReligions:     string[];
  facePhotos:        File[];
  stylePhotos:       File[];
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

export function validateSignup(form: FormData, now: Date = new Date()): SignupResult {
  const errors: FieldErrors = {};
  const year                = now.getFullYear();

  const phone    = normalizePhone(text(form, "phone"));
  const password = String(form.get("password") ?? "");
  if (phone === null) {
    errors.phone = "휴대폰 번호를 올바르게 입력해 주세요.";
  }
  // 개발 환경의 고정 테스트 계정만 비밀번호 규칙을 건너뛴다. (운영에서는 항상 규칙 적용)
  if (!isDummyAccount(phone, password) && (password.length < LIMITS.PASSWORD_MIN || password.length > LIMITS.PASSWORD_MAX
    || !/[A-Za-z]/.test(password) || !/\d/.test(password))) {
    errors.password = `비밀번호는 영문과 숫자를 포함해 ${LIMITS.PASSWORD_MIN}자 이상이어야 합니다.`;
  }
  if (password !== String(form.get("passwordConfirm") ?? "")) {
    errors.passwordConfirm = "비밀번호가 일치하지 않습니다.";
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
  }

  const height = Number(text(form, "height"));
  if (!Number.isInteger(height) || height < LIMITS.HEIGHT_MIN || height > LIMITS.HEIGHT_MAX) {
    errors.height = `키는 ${LIMITS.HEIGHT_MIN}~${LIMITS.HEIGHT_MAX}cm 로 입력해 주세요.`;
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

  const intro     = text(form, "intro");
  const idealType = text(form, "idealType");
  if (intro.length < LIMITS.TEXT_MIN || intro.length > LIMITS.TEXT_MAX) {
    errors.intro = `자기소개를 ${LIMITS.TEXT_MIN}자 이상 입력해 주세요.`;
  }
  if (idealType.length < LIMITS.TEXT_MIN || idealType.length > LIMITS.TEXT_MAX) {
    errors.idealType = `이상형을 ${LIMITS.TEXT_MIN}자 이상 입력해 주세요.`;
  }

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
    errors.prefAgeMin = "선호 나이의 최소가 최대보다 클 수 없습니다.";
  }
  if (prefHeightMin !== null && prefHeightMax !== null && prefHeightMin > prefHeightMax) {
    errors.prefHeightMin = "선호 키의 최소가 최대보다 클 수 없습니다.";
  }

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

  const facePhotos  = files(form, "facePhotos");
  const stylePhotos = files(form, "stylePhotos");
  if (facePhotos.length !== LIMITS.FACE_PHOTO_COUNT) {
    errors.facePhotos = `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장이 필요합니다.`;
  }
  if (stylePhotos.length < LIMITS.STYLE_PHOTO_MIN || stylePhotos.length > LIMITS.STYLE_PHOTO_MAX) {
    errors.stylePhotos = `스타일 사진은 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장이 필요합니다.`;
  }
  if ([...facePhotos, ...stylePhotos].some((f) => f.size > LIMITS.PHOTO_MAX_BYTES)) {
    errors.photos = "사진은 한 장당 5MB 이하여야 합니다.";
  }

  if (Object.keys(errors).length > 0 || phone === null) {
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
      intro,
      idealType,
      prefAgeMin,
      prefAgeMax,
      prefHeightMin,
      prefHeightMax,
      prefRegions,
      prefSmoker:       prefSmoker as PrefSmoker,
      prefDrinkMax:     prefDrinkMax || null,
      prefReligions,
      facePhotos,
      stylePhotos,
    },
  };
}
