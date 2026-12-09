"use client";

import type { VisibilityKey } from "@/features/member/domain/profile-visibility";
import type { ReactNode } from "react";
import { AdminRangeSlider, type AdminRange } from "@/shared/components/admin/AdminRangeSlider";
import { FormField } from "@/shared/components/admin/ui";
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
  PROFILE_TEXT_FIELDS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  birthYearOfKoreanAge,
  fitSliderRange,
  koreanAge,
  levelLabel,
  prefSliderRanges,
  type LevelOption,
} from "@/features/member/domain/member-options";
import { PREF_FULL_RANGE, type MemberProfileForm } from "@/features/member/domain/member-profile-form";

/** 관리자 회원 상세(MemberDetailForm)의 프로필·선호 조건 입력 칸. 값은 MemberDetailForm 의 form 상태이고, 바꾸면 set 으로 알린다. */

// ───────────────────────── 수정 ─────────────────────────

type Setter = <K extends keyof MemberProfileForm>(key: K, value: MemberProfileForm[K]) => void;

function Col({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={wide ? "col-12" : "col-12 col-md-6"}>{children}</div>;
}

function TextInput({ label, value, onChange, max, type = "text" }: { label: string; value: string | number; onChange: (v: string) => void; max?: number; type?: string }) {
  return (
    <FormField label={label}>
      <input type={type} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} className="form-control" />
    </FormField>
  );
}

function SelectInput({ label, value, onChange, options }: { label: string; value: string | number; onChange: (v: string) => void; options: { value: string | number; label: string }[] }) {
  return (
    <FormField label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="form-select">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

const plain  = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));
const levels = (options: LevelOption[]) => options.map((o) => ({ value: o.level, label: o.label }));
const yesNoOptions = [
  { value: "yes", label: "있어요" },
  { value: "no",  label: "없어요" },
];

/** 여러 개 고르는 칩(체크박스). max 를 넘으면 더 고를 수 없다. */
function Chips({ label, hint, options, value, onChange, max }: { label: string; hint?: string; options: readonly string[]; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  return (
    <FormField label={label} hint={hint}>
      <div className="form-selectgroup">
        {options.map((o) => {
          const checked = value.includes(o);

          return (
            <label key={o} className="form-selectgroup-item">
              <input
                type="checkbox"
                className="form-selectgroup-input"
                checked={checked}
                disabled={!checked && max !== undefined && value.length >= max}
                onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((v) => v !== o))}
              />
              <span className="form-selectgroup-label">{o}</span>
            </label>
          );
        })}
      </div>
    </FormField>
  );
}

/** 학력·연봉 등 공개 설정 항목의 라벨 뒤에 소개 상대에게 보이는지 붙인다. */
const withVisibility = (label: string, key: VisibilityKey, publicFields: string[]): string => `${label} · ${publicFields.includes(key) ? "상대에게 공개" : "비공개"}`;

export function ProfileFields({ form, set, disabled, publicFields }: { form: MemberProfileForm; set: Setter; disabled: boolean; publicFields: string[] }) {
  return (
    <fieldset disabled={disabled} className="row">
      <Col><TextInput label="이름" value={form.name} max={LIMITS.NAME_MAX} onChange={(v) => set("name", v)} /></Col>
      <Col><SelectInput label="성별" value={form.gender} options={GENDER_OPTIONS.map((g) => ({ value: g.value, label: g.label }))} onChange={(v) => set("gender", v)} /></Col>
      <Col><TextInput label="출생연도" type="number" value={form.birthYear} onChange={(v) => set("birthYear", Number(v))} /></Col>
      <Col><TextInput label="키(cm)" type="number" value={form.height} onChange={(v) => set("height", Number(v))} /></Col>
      <Col><TextInput label="직업" value={form.job} max={LIMITS.JOB_MAX} onChange={(v) => set("job", v)} /></Col>
      <Col><SelectInput label="MBTI" value={form.mbti} options={plain(MBTI_OPTIONS)} onChange={(v) => set("mbti", v)} /></Col>
      <Col><SelectInput label="거주 지역(시·도)" value={form.region} options={plain(REGION_OPTIONS)} onChange={(v) => set("region", v)} /></Col>
      <Col><TextInput label="구·동" value={form.regionDetail} max={LIMITS.REGION_DETAIL_MAX} onChange={(v) => set("regionDetail", v)} /></Col>
      <Col><SelectInput label="흡연" value={form.isSmoker ? "yes" : "no"} options={[{ value: "no", label: "비흡연" }, { value: "yes", label: "흡연" }]} onChange={(v) => set("isSmoker", v === "yes")} /></Col>
      <Col><SelectInput label="음주" value={form.drinkFrequency} options={plain(DRINK_FREQUENCY_OPTIONS)} onChange={(v) => set("drinkFrequency", v)} /></Col>
      <Col><SelectInput label="종교" value={form.religion} options={plain(RELIGION_OPTIONS)} onChange={(v) => set("religion", v)} /></Col>
      <Col><SelectInput label={withVisibility("학력", "education", publicFields)} value={form.educationLevel} options={levels(EDUCATION_OPTIONS)} onChange={(v) => set("educationLevel", Number(v))} /></Col>
      <Col><SelectInput label={withVisibility("자산", "asset", publicFields)} value={form.assetLevel} options={levels(ASSET_OPTIONS)} onChange={(v) => set("assetLevel", Number(v))} /></Col>
      <Col><SelectInput label={withVisibility("연봉", "income", publicFields)} value={form.incomeLevel} options={levels(INCOME_OPTIONS)} onChange={(v) => set("incomeLevel", Number(v))} /></Col>
      <Col><SelectInput label={withVisibility("자차", "car", publicFields)} value={form.hasCar ? "yes" : "no"} options={yesNoOptions} onChange={(v) => set("hasCar", v === "yes")} /></Col>
      <Col><SelectInput label={withVisibility("자가", "home", publicFields)} value={form.ownsHome ? "yes" : "no"} options={yesNoOptions} onChange={(v) => set("ownsHome", v === "yes")} /></Col>
      <Col wide>
        <Chips label="취미" hint={`1~${LIMITS.HOBBY_MAX_COUNT}개`} options={HOBBY_OPTIONS} value={form.hobbies} max={LIMITS.HOBBY_MAX_COUNT} onChange={(v) => set("hobbies", v)} />
      </Col>
      {PROFILE_TEXT_FIELDS.map((field) => (
        <Col key={field.key} wide>
          <FormField label={field.label} hint={`${LIMITS.TEXT_MIN}~${LIMITS.TEXT_MAX}자`}>
            <textarea rows={field.rows} value={form[field.key]} maxLength={LIMITS.TEXT_MAX} onChange={(e) => set(field.key, e.target.value)} className="form-control" />
          </FormField>
        </Col>
      ))}
    </fieldset>
  );
}

/** 선호 나이는 출생연도 범위로 저장되어 있어, 화면에서는 가입 때와 같이 나이 슬라이더로 다룬다(나이 = 올해 - 출생연도). */
export function PrefFields({ form, set, disabled, year }: { form: MemberProfileForm; set: Setter; disabled: boolean; year: number }) {
  const { BIRTH_YEAR, HEIGHT } = PREF_FULL_RANGE;

  const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
  // 나이·키 슬라이더 범위는 상대 성별의 가입 조건에 맞춘다(회원 화면과 같은 prefSliderRanges).
  const { age: [AGE_MIN, AGE_MAX], height: [HEIGHT_MIN, HEIGHT_MAX] } = prefSliderRanges(form.gender);

  // 저장값 -> 슬라이더 값. 범위 전체(제한 없음)는 슬라이더의 양 끝이다.
  const age: AdminRange    = [
    form.prefBirthYearMax >= BIRTH_YEAR.max ? AGE_MIN : clamp(koreanAge(year, form.prefBirthYearMax), AGE_MIN, AGE_MAX),
    form.prefBirthYearMin <= BIRTH_YEAR.min ? AGE_MAX : clamp(koreanAge(year, form.prefBirthYearMin), AGE_MIN, AGE_MAX),
  ];
  const height: AdminRange = [clamp(form.prefHeightMin, HEIGHT_MIN, HEIGHT_MAX), clamp(form.prefHeightMax, HEIGHT_MIN, HEIGHT_MAX)];

  const levelOf = (options: LevelOption[]) => ({ min: options[0].level, max: options[options.length - 1].level });
  const ed      = levelOf(EDUCATION_OPTIONS);
  const asset   = levelOf(ASSET_OPTIONS);
  const income  = levelOf(INCOME_OPTIONS);

  return (
    <fieldset disabled={disabled}>
      <AdminRangeSlider
        label="상대의 나이"
        min={AGE_MIN}
        max={AGE_MAX}
        unit="세"
        value={age}
        defaultRange={fitSliderRange([25, 35], [AGE_MIN, AGE_MAX])}
        onChange={([lo, hi]) => {
          set("prefBirthYearMin", hi >= AGE_MAX ? BIRTH_YEAR.min : birthYearOfKoreanAge(year, hi));
          set("prefBirthYearMax", lo <= AGE_MIN ? BIRTH_YEAR.max : birthYearOfKoreanAge(year, lo));
        }}
      />
      <Chips label="선호 지역" hint="고르지 않으면 상관없음" options={REGION_OPTIONS} value={form.prefRegions} onChange={(v) => set("prefRegions", v)} />
      <AdminRangeSlider
        label="상대의 키"
        min={HEIGHT_MIN}
        max={HEIGHT_MAX}
        unit="cm"
        value={height}
        defaultRange={fitSliderRange([160, 180], [HEIGHT_MIN, HEIGHT_MAX])}
        onChange={([lo, hi]) => {
          set("prefHeightMin", lo <= HEIGHT_MIN ? HEIGHT.min : lo);
          set("prefHeightMax", hi >= HEIGHT_MAX ? HEIGHT.max : hi);
        }}
      />
      <div className="row">
        <Col><SelectInput label="선호 흡연" value={form.prefSmoker} options={PREF_SMOKER_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} onChange={(v) => set("prefSmoker", v)} /></Col>
        <Col><SelectInput label="선호 음주 상한" value={form.prefDrinkMax} options={plain(DRINK_FREQUENCY_OPTIONS)} onChange={(v) => set("prefDrinkMax", v)} /></Col>
      </div>
      <Chips label="선호 종교" hint="고르지 않으면 상관없음" options={RELIGION_OPTIONS} value={form.prefReligions} onChange={(v) => set("prefReligions", v)} />
      <AdminRangeSlider
        label="상대의 학력"
        min={ed.min}
        max={ed.max}
        format={(n) => levelLabel(EDUCATION_OPTIONS, n)}
        value={[form.prefEducationMin, form.prefEducationMax]}
        defaultRange={[3, 4]}
        onChange={([lo, hi]) => {
          set("prefEducationMin", lo);
          set("prefEducationMax", hi);
        }}
      />
      <AdminRangeSlider
        label="상대의 연봉"
        min={income.min}
        max={income.max}
        format={(n) => levelLabel(INCOME_OPTIONS, n)}
        value={[form.prefIncomeMin, form.prefIncomeMax]}
        defaultRange={[2, 5]}
        onChange={([lo, hi]) => {
          set("prefIncomeMin", lo);
          set("prefIncomeMax", hi);
        }}
      />
      <AdminRangeSlider
        label="상대의 자산 규모"
        min={asset.min}
        max={asset.max}
        format={(n) => levelLabel(ASSET_OPTIONS, n)}
        value={[form.prefAssetMin, form.prefAssetMax]}
        defaultRange={[2, 5]}
        onChange={([lo, hi]) => {
          set("prefAssetMin", lo);
          set("prefAssetMax", hi);
        }}
      />
      <div className="row">
        <Col>
          <label className="form-check form-switch">
            <input type="checkbox" className="form-check-input" checked={form.prefCarRequired} onChange={(e) => set("prefCarRequired", e.target.checked)} />
            <span className="form-check-label">자차 있는 분만</span>
          </label>
        </Col>
        <Col>
          <label className="form-check form-switch">
            <input type="checkbox" className="form-check-input" checked={form.prefHomeRequired} onChange={(e) => set("prefHomeRequired", e.target.checked)} />
            <span className="form-check-label">자가 있는 분만</span>
          </label>
        </Col>
      </div>
    </fieldset>
  );
}
