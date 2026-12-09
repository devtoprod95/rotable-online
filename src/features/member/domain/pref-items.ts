/**
 * 선호 조건 항목과 "제한을 걸었는가" 판정. 단일 저장소.
 * 회원은 자신이 제한을 건 선호 조건 중에서, 가진 개수(member_accounts.pref_pick_limit, 기본 1)만큼을 중요 조건으로 고른다.
 * 값의 원본은 member_profiles 의 pref_* 컬럼이고, 고른 결과는 member_pref_picks 에 항목 키만 저장한다.
 */
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  INCOME_OPTIONS,
  LIMITS,
  PREF_SMOKER,
  koreanAge,
  levelLabel,
  type LevelOption,
} from "@/features/member/domain/member-options";
import { PREF_FULL_RANGE } from "@/features/member/domain/member-profile-form";
import type { PrefValues } from "@/features/member/domain/preference-form";

/** 선호 조건 화면(정하기 + 중요 조건 고르기를 한 페이지에서). 예전 /picks 는 PICKS_PATH 로 넘긴다. */
export const PREFERENCES_PATH = "/me/preferences";
export const PICKS_PATH       = `${PREFERENCES_PATH}#picks`; // 같은 화면의 "중요 조건 고르기" 칸

export const PREF_ITEMS = [
  { key: "age",       label: "나이" },
  { key: "region",    label: "지역" },
  { key: "height",    label: "키" },
  { key: "smoker",    label: "흡연" },
  { key: "religion",  label: "종교" },
  { key: "education", label: "학력" },
  { key: "income",    label: "연봉" },
  { key: "drink",     label: "음주" },
  { key: "asset",     label: "자산 규모" },
  { key: "car",       label: "자차" },
  { key: "home",      label: "자가" },
] as const;

export type PrefKey = (typeof PREF_ITEMS)[number]["key"];

export const PREF_KEYS: readonly string[] = PREF_ITEMS.map((i) => i.key);

export interface ActivePrefItem {
  key:   PrefKey;
  label: string;
  value: string; // 회원이 정한 값을 보기 좋게 쓴 글
}

const isFullLevel = (options: LevelOption[], min: number, max: number): boolean => min <= options[0].level && max >= options[options.length - 1].level;

const levelText = (options: LevelOption[], min: number, max: number): string => `${levelLabel(options, min)} ~ ${levelLabel(options, max)}`;

/**
 * 회원이 "상관없음"이 아니라 실제로 제한을 건 선호 항목만 돌려준다(고를 수 있는 후보). 판정 규칙은 여기 한 곳에만 둔다.
 * year 는 선호 나이(출생연도 범위 → 나이)를 계산할 올해다.
 */
export function activePrefItems(p: PrefValues, year: number): ActivePrefItem[] {
  const { BIRTH_YEAR, HEIGHT } = PREF_FULL_RANGE;
  const items: (ActivePrefItem | null)[] = [];

  const ageFrom = p.prefBirthYearMax >= BIRTH_YEAR.max ? null : koreanAge(year, p.prefBirthYearMax);
  const ageTo   = p.prefBirthYearMin <= BIRTH_YEAR.min ? null : koreanAge(year, p.prefBirthYearMin);
  items.push(ageFrom === null && ageTo === null ? null : { key: "age", label: "나이", value: `${ageFrom ?? LIMITS.ADULT_AGE}세 ~ ${ageTo === null ? "" : `${ageTo}세`}` });

  items.push(p.prefRegions.length > 0 ? { key: "region", label: "지역", value: p.prefRegions.join(", ") } : null);

  items.push(
    p.prefHeightMin <= HEIGHT.min && p.prefHeightMax >= HEIGHT.max
      ? null
      : { key: "height", label: "키", value: `${p.prefHeightMin <= HEIGHT.min ? "" : `${p.prefHeightMin}cm`} ~ ${p.prefHeightMax >= HEIGHT.max ? "" : `${p.prefHeightMax}cm`}` },
  );

  items.push(p.prefSmoker === PREF_SMOKER.NON_SMOKER ? { key: "smoker", label: "흡연", value: "비흡연자만" } : null);
  items.push(p.prefReligions.length > 0 ? { key: "religion", label: "종교", value: p.prefReligions.join(", ") } : null);
  items.push(isFullLevel(EDUCATION_OPTIONS, p.prefEducationMin, p.prefEducationMax) ? null : { key: "education", label: "학력", value: levelText(EDUCATION_OPTIONS, p.prefEducationMin, p.prefEducationMax) });
  items.push(isFullLevel(INCOME_OPTIONS, p.prefIncomeMin, p.prefIncomeMax) ? null : { key: "income", label: "연봉", value: levelText(INCOME_OPTIONS, p.prefIncomeMin, p.prefIncomeMax) });
  items.push(p.prefDrinkMax === DRINK_FREQUENCY_OPTIONS[DRINK_FREQUENCY_OPTIONS.length - 1] ? null : { key: "drink", label: "음주", value: `${p.prefDrinkMax} 이하` });
  items.push(isFullLevel(ASSET_OPTIONS, p.prefAssetMin, p.prefAssetMax) ? null : { key: "asset", label: "자산 규모", value: levelText(ASSET_OPTIONS, p.prefAssetMin, p.prefAssetMax) });
  items.push(p.prefCarRequired ? { key: "car", label: "자차", value: "있는 분만" } : null);
  items.push(p.prefHomeRequired ? { key: "home", label: "자가", value: "있는 분만" } : null);

  return items.filter((item): item is ActivePrefItem => item !== null);
}

/** 이 회원이 골라야 하는 개수: 운영진이 정한 수와 후보 수 중 작은 쪽. 0 이면 고를 것이 없다. */
export const requiredPickCount = (limit: number, activeCount: number): number => Math.min(limit, activeCount);
