import "server-only";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  INCOME_OPTIONS,
  LIMITS,
  MBTI_OPTIONS,
  PREF_SMOKER_OPTIONS,
  PROFILE_TEXT_LABEL,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  birthYearOfKoreanAge,
  type LevelOption,
} from "@/features/member/domain/member-options";
import { PREF_FULL_RANGE, type MemberProfileForm } from "@/features/member/domain/member-profile-form";

/**
 * 관리자가 회원의 프로필·선호 조건을 고칠 때 받는 값의 검증. 선택지와 제한값은 가입 검증과 같은 정의(member-options)를 쓴다.
 * 선호 조건의 "제한 없음"은 범위 전체 값으로 보낸다(출생연도 1900~2100, 키 100~250, 학력·자산·연봉은 선택지 전체).
 */
export type MemberEditInput = MemberProfileForm;

export type MemberEditResult = { ok: true; value: MemberEditInput } | { ok: false; message: string };

class Invalid extends Error {}

export function validateMemberEdit(body: unknown): MemberEditResult {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;

  const text = (key: string, label: string, min: number, max: number): string => {
    const value = typeof b[key] === "string" ? (b[key] as string).trim() : "";
    if (value.length < min || value.length > max) {
      throw new Invalid(`${label}은(는) ${min}~${max}자로 입력해 주세요.`);
    }

    return value;
  };

  const int = (key: string, label: string, min: number, max: number): number => {
    const value = Number(b[key]);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Invalid(`${label}은(는) ${min}~${max} 사이 숫자로 입력해 주세요.`);
    }

    return value;
  };

  const one = (key: string, label: string, allowed: readonly string[]): string => {
    const value = b[key];
    if (typeof value !== "string" || !allowed.includes(value)) {
      throw new Invalid(`${label}을(를) 다시 선택해 주세요.`);
    }

    return value;
  };

  const many = (key: string, label: string, allowed: readonly string[], min: number, max: number): string[] => {
    const value = b[key];
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string" && allowed.includes(v))) {
      throw new Invalid(`${label}을(를) 다시 선택해 주세요.`);
    }

    const unique = [...new Set(value as string[])];
    if (unique.length < min || unique.length > max) {
      throw new Invalid(`${label}은(는) ${min}~${max}개 선택해 주세요.`);
    }

    return unique;
  };

  const flag = (key: string): boolean => b[key] === true;

  const level = (key: string, label: string, options: LevelOption[]): number =>
    int(key, label, options[0].level, options[options.length - 1].level);

  const range = (minKey: string, maxKey: string, label: string, min: number, max: number): [number, number] => {
    const lo = int(minKey, `${label} 최소`, min, max);
    const hi = int(maxKey, `${label} 최대`, min, max);
    if (lo > hi) {
      throw new Invalid(`${label}의 최소가 최대보다 클 수 없어요.`);
    }

    return [lo, hi];
  };

  try {
    const maxBirthYear = birthYearOfKoreanAge(new Date().getFullYear(), LIMITS.ADULT_AGE);
    const [prefBirthYearMin, prefBirthYearMax] = range("prefBirthYearMin", "prefBirthYearMax", "선호 출생연도", PREF_FULL_RANGE.BIRTH_YEAR.min, PREF_FULL_RANGE.BIRTH_YEAR.max);
    const [prefHeightMin, prefHeightMax]       = range("prefHeightMin", "prefHeightMax", "선호 키", PREF_FULL_RANGE.HEIGHT.min, PREF_FULL_RANGE.HEIGHT.max);
    const [prefEducationMin, prefEducationMax] = range("prefEducationMin", "prefEducationMax", "선호 학력", EDUCATION_OPTIONS[0].level, EDUCATION_OPTIONS[EDUCATION_OPTIONS.length - 1].level);
    const [prefAssetMin, prefAssetMax]         = range("prefAssetMin", "prefAssetMax", "선호 자산", ASSET_OPTIONS[0].level, ASSET_OPTIONS[ASSET_OPTIONS.length - 1].level);
    const [prefIncomeMin, prefIncomeMax]       = range("prefIncomeMin", "prefIncomeMax", "선호 연봉", INCOME_OPTIONS[0].level, INCOME_OPTIONS[INCOME_OPTIONS.length - 1].level);

    return {
      ok:    true,
      value: {
        name:           text("name", "이름", 1, LIMITS.NAME_MAX),
        gender:         one("gender", "성별", GENDER_OPTIONS.map((g) => g.value)),
        birthYear:      int("birthYear", "출생연도", LIMITS.MIN_BIRTH_YEAR, maxBirthYear),
        height:         int("height", "키", LIMITS.HEIGHT_MIN, LIMITS.HEIGHT_MAX),
        job:            text("job", "직업", 1, LIMITS.JOB_MAX),
        region:         one("region", "거주 지역", REGION_OPTIONS),
        regionDetail:   text("regionDetail", "구·동", 1, LIMITS.REGION_DETAIL_MAX),
        mbti:           one("mbti", "MBTI", MBTI_OPTIONS),
        isSmoker:       flag("isSmoker"),
        drinkFrequency: one("drinkFrequency", "음주", DRINK_FREQUENCY_OPTIONS),
        religion:       one("religion", "종교", RELIGION_OPTIONS),
        hobbies:        many("hobbies", "취미", HOBBY_OPTIONS, 1, LIMITS.HOBBY_MAX_COUNT),
        educationLevel: level("educationLevel", "학력", EDUCATION_OPTIONS),
        assetLevel:     level("assetLevel", "자산", ASSET_OPTIONS),
        incomeLevel:    level("incomeLevel", "연봉", INCOME_OPTIONS),
        hasCar:         flag("hasCar"),
        ownsHome:       flag("ownsHome"),
        // 소개 세 문항. 이름의 원본은 PROFILE_TEXT_FIELDS
        personality:    text("personality", PROFILE_TEXT_LABEL.personality, LIMITS.TEXT_MIN, LIMITS.TEXT_MAX),
        charm:          text("charm", PROFILE_TEXT_LABEL.charm, LIMITS.TEXT_MIN, LIMITS.TEXT_MAX),
        idealType:      text("idealType", PROFILE_TEXT_LABEL.idealType, LIMITS.TEXT_MIN, LIMITS.TEXT_MAX),

        prefBirthYearMin,
        prefBirthYearMax,
        prefHeightMin,
        prefHeightMax,
        prefRegions:      many("prefRegions", "선호 지역", REGION_OPTIONS, 0, REGION_OPTIONS.length),
        prefSmoker:       one("prefSmoker", "선호 흡연", PREF_SMOKER_OPTIONS.map((o) => o.value)),
        prefDrinkMax:     one("prefDrinkMax", "선호 음주 상한", DRINK_FREQUENCY_OPTIONS),
        prefReligions:    many("prefReligions", "선호 종교", RELIGION_OPTIONS, 0, RELIGION_OPTIONS.length),
        prefEducationMin,
        prefEducationMax,
        prefAssetMin,
        prefAssetMax,
        prefIncomeMin,
        prefIncomeMax,
        prefCarRequired:  flag("prefCarRequired"),
        prefHomeRequired: flag("prefHomeRequired"),
      },
    };
  } catch (error) {
    if (error instanceof Invalid) {
      return { ok: false, message: error.message };
    }

    throw error;
  }
}
