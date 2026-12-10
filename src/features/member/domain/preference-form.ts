/**
 * 폼(FormData)에서 선호 조건을 읽는 규칙. 단일 저장소: 서버 검증(signup-validator)과 선호 조건 화면의 실시간 미리보기(선호 조건 후보)가 같이 쓴다.
 * 클라이언트에서도 쓰므로 서버 전용 코드를 넣지 않는다.
 */
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  INCOME_OPTIONS,
  LIMITS,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  birthYearOfKoreanAge,
  type LevelOption,
  type PrefSmoker,
} from "@/features/member/domain/member-options";
import { PREF_FULL_RANGE, type MemberProfileForm } from "@/features/member/domain/member-profile-form";

export type FieldErrors = Record<string, string>;

export const text = (form: FormData, key: string): string => String(form.get(key) ?? "").trim();

export function optionalInt(form: FormData, key: string): number | null {
  const raw = text(form, key);

  return raw === "" ? null : Number(raw);
}

/** 순서 있는 선택지(level) 하나. 목록에 없는 값이면 null. */
export function level(form: FormData, key: string, options: LevelOption[]): number | null {
  const value = Number(text(form, key));

  return options.some((o) => o.level === value) ? value : null;
}

/** 선택 순서를 유지하면서 허용된 값만, 중복 없이 남긴다. */
export function pickOrdered(form: FormData, key: string, allowed: readonly string[], errors: FieldErrors): string[] {
  const values = form.getAll(key).map(String);
  if (values.some((v) => !allowed.includes(v))) {
    errors[key] = "올바르지 않은 선택값입니다.";
  }

  return [...new Set(values.filter((v) => allowed.includes(v)))];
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

export function parsePreferences(form: FormData, errors: FieldErrors, year: number): ParsedPreferences {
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

  // 선호 나이는 출생연도 범위로 바꿔 저장한다(한국식 나이, birthYearOfKoreanAge). 최대 나이 -> 출생연도 하한, 최소 나이 -> 상한.
  const prefBirthYearMin = prefAgeMax === null ? null : birthYearOfKoreanAge(year, prefAgeMax);
  const prefBirthYearMax = prefAgeMin === null ? null : birthYearOfKoreanAge(year, prefAgeMin);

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


/** activePrefItems 가 보는 선호 값. MemberProfileForm 의 pref* 부분 */
export type PrefValues = Pick<MemberProfileForm,
  "prefBirthYearMin" | "prefBirthYearMax" | "prefHeightMin" | "prefHeightMax" | "prefRegions" | "prefSmoker" | "prefDrinkMax" | "prefReligions" |
  "prefEducationMin" | "prefEducationMax" | "prefAssetMin" | "prefAssetMax" | "prefIncomeMin" | "prefIncomeMax" | "prefCarRequired" | "prefHomeRequired">;

/**
 * 폼에서 읽은 값(null = 제한 없음)을 "제한 없음 = 범위 전체" 값으로 바꾼다(MemberProfileForm 과 같은 표현).
 * 저장은 DB 기본값이 원본이고(updateMemberPreferences), 이 값은 후보 계산(activePrefItems)에만 쓴다.
 */
export function prefValuesOf(p: ParsedPreferences): PrefValues {
  const ends = (options: LevelOption[]): [number, number] => [options[0].level, options[options.length - 1].level];

  return {
    prefBirthYearMin: p.prefBirthYearMin ?? PREF_FULL_RANGE.BIRTH_YEAR.min,
    prefBirthYearMax: p.prefBirthYearMax ?? PREF_FULL_RANGE.BIRTH_YEAR.max,
    prefHeightMin:    p.prefHeightMin ?? PREF_FULL_RANGE.HEIGHT.min,
    prefHeightMax:    p.prefHeightMax ?? PREF_FULL_RANGE.HEIGHT.max,
    prefRegions:      p.prefRegions,
    prefSmoker:       p.prefSmoker,
    prefDrinkMax:     p.prefDrinkMax ?? DRINK_FREQUENCY_OPTIONS[DRINK_FREQUENCY_OPTIONS.length - 1],
    prefReligions:    p.prefReligions,
    prefEducationMin: p.prefEducationMin ?? ends(EDUCATION_OPTIONS)[0],
    prefEducationMax: p.prefEducationMax ?? ends(EDUCATION_OPTIONS)[1],
    prefAssetMin:     p.prefAssetMin ?? ends(ASSET_OPTIONS)[0],
    prefAssetMax:     p.prefAssetMax ?? ends(ASSET_OPTIONS)[1],
    prefIncomeMin:    p.prefIncomeMin ?? ends(INCOME_OPTIONS)[0],
    prefIncomeMax:    p.prefIncomeMax ?? ends(INCOME_OPTIONS)[1],
    prefCarRequired:  p.prefCarRequired,
    prefHomeRequired: p.prefHomeRequired,
  };
}
