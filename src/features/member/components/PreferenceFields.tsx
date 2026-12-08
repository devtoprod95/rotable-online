"use client";

import { useState } from "react";
import { Field, inputClass, PairRadios, radioClass } from "@/shared/components/form-ui";
import { MultiChips } from "@/shared/components/MultiChips";
import { RangeSlider, type Range } from "@/shared/components/RangeSlider";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  INCOME_OPTIONS,
  PREF_REQUIRED_OPTIONS,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  fitSliderRange,
  levelLabel,
  type LevelOption,
  type SliderRange,
} from "@/features/member/domain/member-options";
import type { ReapplyInitial } from "@/features/member/domain/member-profile-form";

const levelRange = (options: LevelOption[]): Range => [options[0].level, options[options.length - 1].level];

/** 저장된 범위를 슬라이더 범위 안으로 맞춘다. 범위 밖(= 제한 없음)이면 슬라이더 끝값이 된다. */
const clampRange = (min: number, max: number, lo: number, hi: number): Range => [Math.max(lo, Math.min(hi, min)), Math.max(lo, Math.min(hi, max))];

/**
 * 선호 조건 폼의 상태. 가입(SignupForm)과 내 정보의 선호 조건 수정이 같이 쓴다.
 * initial 이 있으면 그 값으로 채운다. ranges 는 나이·키 슬라이더 범위(prefSliderRanges).
 */
export function usePreferenceState(initial: ReapplyInitial | undefined, ranges: { age: SliderRange; height: SliderRange }) {
  const [prefRegions, setPrefRegions]       = useState<string[]>(initial?.prefRegions ?? []);
  const [prefReligions, setPrefReligions]   = useState<string[]>(initial?.prefReligions ?? []);
  const [ageRange, setAgeRange]             = useState<Range>(initial ? [initial.prefAgeMin, initial.prefAgeMax] : ranges.age);
  const [heightRange, setHeightRange]       = useState<Range>(initial ? clampRange(initial.prefHeightMin, initial.prefHeightMax, ranges.height[0], ranges.height[1]) : ranges.height);
  const [educationRange, setEducationRange] = useState<Range>(initial ? [initial.prefEducationMin, initial.prefEducationMax] : levelRange(EDUCATION_OPTIONS));
  const [incomeRange, setIncomeRange]       = useState<Range>(initial ? [initial.prefIncomeMin, initial.prefIncomeMax] : levelRange(INCOME_OPTIONS));
  const [assetRange, setAssetRange]         = useState<Range>(initial ? [initial.prefAssetMin, initial.prefAssetMax] : levelRange(ASSET_OPTIONS));

  return {
    prefRegions, setPrefRegions, prefReligions, setPrefReligions,
    ageRange, setAgeRange, heightRange, setHeightRange,
    educationRange, setEducationRange, incomeRange, setIncomeRange, assetRange, setAssetRange,
  };
}

export type PreferenceState = ReturnType<typeof usePreferenceState>;

/** 선호 조건 입력칸 모음(구역 제목은 쓰는 쪽이 정한다). 값은 state 로 들고, 폼 제출 때 이름 있는 입력(hidden 포함)으로 나간다. */
export function PreferenceFields({ state, errors, initial, ranges }: { state: PreferenceState; errors: Record<string, string>; initial?: ReapplyInitial; ranges: { age: SliderRange; height: SliderRange } }) {
  return (
    <>
      {/* 중요도가 높은 조건부터 위에 둔다: 나이 > 지역 > 키 > 흡연 > 종교 > 학력 > 연봉 > 음주 > 자산 > 자차·자가 */}
      <Field label="상대의 나이" error={errors.prefAgeMin ?? errors.prefAgeMax}>
        <RangeSlider name="prefAge" min={ranges.age[0]} max={ranges.age[1]} unit="세" value={state.ageRange} defaultRange={fitSliderRange([25, 35], ranges.age)} onChange={state.setAgeRange} />
      </Field>
      <Field label="선호 지역 (여러 개 선택 가능)" error={errors.prefRegions}>
        <MultiChips name="prefRegions" options={REGION_OPTIONS} value={state.prefRegions} onChange={state.setPrefRegions} anyLabel="상관없음" />
      </Field>
      <Field label="상대의 키" error={errors.prefHeightMin ?? errors.prefHeightMax}>
        <RangeSlider name="prefHeight" min={ranges.height[0]} max={ranges.height[1]} unit="cm" value={state.heightRange} defaultRange={fitSliderRange([160, 180], ranges.height)} onChange={state.setHeightRange} />
      </Field>
      <Field label="상대의 흡연" error={errors.prefSmoker}>
        <div className="grid grid-cols-2 gap-2">
          {PREF_SMOKER_OPTIONS.map((o) => (
            <label key={o.value} className={radioClass}>
              <input type="radio" name="prefSmoker" value={o.value} defaultChecked={o.value === (initial?.prefSmoker ?? "any")} /> {o.label}
            </label>
          ))}
        </div>
      </Field>
      <Field label="선호 종교 (여러 개 선택 가능)" error={errors.prefReligions}>
        <MultiChips name="prefReligions" options={RELIGION_OPTIONS} value={state.prefReligions} onChange={state.setPrefReligions} anyLabel="상관없음" />
      </Field>
      <Field label="상대의 학력" error={errors.prefEducationMin}>
        <RangeSlider
          name="prefEducation"
          min={EDUCATION_OPTIONS[0].level}
          max={EDUCATION_OPTIONS[EDUCATION_OPTIONS.length - 1].level}
          format={(n) => levelLabel(EDUCATION_OPTIONS, n)}
          value={state.educationRange}
          defaultRange={[3, 4]}
          onChange={state.setEducationRange}
        />
      </Field>
      <Field label="상대의 연봉" error={errors.prefIncomeMin}>
        <RangeSlider
          name="prefIncome"
          min={INCOME_OPTIONS[0].level}
          max={INCOME_OPTIONS[INCOME_OPTIONS.length - 1].level}
          format={(n) => levelLabel(INCOME_OPTIONS, n)}
          value={state.incomeRange}
          defaultRange={[2, 5]}
          onChange={state.setIncomeRange}
        />
      </Field>
      <Field label="상대의 음주" error={errors.prefDrinkMax}>
        <select name="prefDrinkMax" defaultValue={initial && initial.prefDrinkMax !== DRINK_FREQUENCY_OPTIONS[DRINK_FREQUENCY_OPTIONS.length - 1] ? initial.prefDrinkMax : ""} className={inputClass}>
          <option value="">상관없음</option>
          {DRINK_FREQUENCY_OPTIONS.map((d) => <option key={d} value={d}>{d} 이하</option>)}
        </select>
      </Field>
      <Field label="상대의 자산 규모" error={errors.prefAssetMin}>
        <RangeSlider
          name="prefAsset"
          min={ASSET_OPTIONS[0].level}
          max={ASSET_OPTIONS[ASSET_OPTIONS.length - 1].level}
          format={(n) => levelLabel(ASSET_OPTIONS, n)}
          value={state.assetRange}
          defaultRange={[2, 5]}
          onChange={state.setAssetRange}
        />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="상대의 자차">
          <PairRadios name="prefCar" options={PREF_REQUIRED_OPTIONS} defaultValue={initial?.prefCarRequired ? "required" : "any"} />
        </Field>
        <Field label="상대의 자가">
          <PairRadios name="prefHome" options={PREF_REQUIRED_OPTIONS} defaultValue={initial?.prefHomeRequired ? "required" : "any"} />
        </Field>
      </div>
    </>
  );
}
