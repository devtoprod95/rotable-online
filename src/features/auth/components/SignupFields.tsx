"use client";

import { useSyncExternalStore } from "react";
import { Field, PairRadios, inputClass, radioClass } from "@/shared/components/form-ui";
import { MultiChips } from "@/shared/components/MultiChips";
import { VisibilityFields } from "@/features/member/components/VisibilityFields";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  HAS_OPTIONS,
  INCOME_OPTIONS,
  type LevelOption,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  LIMITS,
  JOIN_MIN_HEIGHT,
  MBTI_OPTIONS,
  PROFILE_TEXT_FIELDS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
  joinAgeText,
  joinBirthYearText,
} from "@/features/member/domain/member-options";
import type { ReapplyInitial } from "@/features/member/domain/member-profile-form";

/**
 * 가입·다시 등록 폼(SignupForm)의 입력 구역 중 상태가 적은 두 구역: 기본 정보, 나를 소개해 주세요.
 * 값은 폼 제출(FormData)로 모으므로 대부분 기본값(defaultValue)만 받는다. 성별·취미만 SignupForm 의 상태다.
 */

/** 순서 있는 선택지(학력·연봉·자산)를 라디오로 보여준다. 값은 level. */
function LevelRadios({ name, options, defaultValue }: { name: string; options: LevelOption[]; defaultValue?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <label key={o.level} className={radioClass + " text-sm"}>
          <input type="radio" name={name} value={o.level} defaultChecked={o.level === defaultValue} /> {o.label}
        </label>
      ))}
    </div>
  );
}

const yesNo = (value: boolean): string => (value ? "yes" : "no");

/**
 * 가입 조건 안내(출생연도·키 칸의 도움말). 원본은 JOIN_AGE·JOIN_MIN_HEIGHT.
 * 화면은 빌드 때 미리 그려지므로 나이(올해 - 출생연도)는 고정 문구로, 받는 출생연도는 브라우저에서 올해를 읽어 다음 줄에 붙인다
 * (서버 렌더에서는 null 이라 나이만 보인다). 실제 범위 확인은 가입 API 가 그해 기준으로 한다.
 */
const noSubscribe = () => () => {};
const thisYear    = () => new Date().getFullYear();
const noYear      = () => null;

const joinHint   = `${GENDER_OPTIONS.map((o) => `${o.label} ${joinAgeText(o.value)}`).join(" · ")}`;
const heightHint = GENDER_OPTIONS.flatMap((o) => (JOIN_MIN_HEIGHT[o.value] ? [`${o.label} ${JOIN_MIN_HEIGHT[o.value]}cm 이상`] : [])).join(" · ") || undefined;

type Errors = Record<string, string>;

/** 기본 정보 구역. 성별을 바꾸면 선호 나이·키 범위가 바뀌어서 onGender 로 알린다. */
export function SignupBasicFields({ errors, initial, onGender, hobbies, onHobbies }: {
  errors:    Errors;
  initial?:  ReapplyInitial;
  onGender:  (gender: string) => void;
  hobbies:   string[];
  onHobbies: (hobbies: string[]) => void;
}) {
  const year      = useSyncExternalStore(noSubscribe, thisYear, noYear);
  const birthHint = year === null ? joinHint : `${joinHint}\n${GENDER_OPTIONS.map((o) => `${o.label} ${joinBirthYearText(o.value, year)}`).join(" · ")}`;

  return (
    <>
      <Field label="성함" error={errors.name}>
        <input name="name" autoComplete="name" maxLength={LIMITS.NAME_MAX} required defaultValue={initial?.name} className={inputClass} />
      </Field>
      <Field label="성별" error={errors.gender}>
        <div className="grid grid-cols-2 gap-2">
          {GENDER_OPTIONS.map((o) => (
            <label key={o.value} className={radioClass}>
              <input type="radio" name="gender" value={o.value} required defaultChecked={o.value === initial?.gender} onChange={() => onGender(o.value)} /> {o.label}
            </label>
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="출생연도" error={errors.birthYear} hint={birthHint}>
          <input name="birthYear" type="number" inputMode="numeric" placeholder="1995" min={LIMITS.MIN_BIRTH_YEAR} required defaultValue={initial?.birthYear} className={inputClass} />
        </Field>
        <Field label="키(cm)" error={errors.height} hint={heightHint}>
          <input name="height" type="number" inputMode="numeric" placeholder="170" min={LIMITS.HEIGHT_MIN} max={LIMITS.HEIGHT_MAX} required defaultValue={initial?.height} className={inputClass} />
        </Field>
      </div>
      <Field label="직업" error={errors.job}>
        <input name="job" maxLength={LIMITS.JOB_MAX} required defaultValue={initial?.job} className={inputClass} />
      </Field>
      <Field label="거주지" error={errors.region ?? errors.regionDetail}>
        <div className="grid grid-cols-[7rem_1fr] gap-2">
          <select name="region" required defaultValue={initial?.region ?? ""} aria-label="시·도" className={inputClass}>
            <option value="" disabled>시·도</option>
            {REGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <input name="regionDetail" maxLength={LIMITS.REGION_DETAIL_MAX} placeholder="예) 강남구" aria-label="구·동" required defaultValue={initial?.regionDetail} className={inputClass} />
        </div>
      </Field>
      <Field label="MBTI" error={errors.mbti}>
        <select name="mbti" required defaultValue={initial?.mbti ?? ""} className={inputClass}>
          <option value="" disabled>선택</option>
          {MBTI_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </Field>
      <Field label="흡연" error={errors.isSmoker}>
        <div className="grid grid-cols-2 gap-2">
          <label className={radioClass}><input type="radio" name="isSmoker" value="no" required defaultChecked={initial ? !initial.isSmoker : false} /> 비흡연</label>
          <label className={radioClass}><input type="radio" name="isSmoker" value="yes" defaultChecked={initial?.isSmoker === true} /> 흡연</label>
        </div>
      </Field>
      <Field label="음주" error={errors.drinkFrequency}>
        <select name="drinkFrequency" required defaultValue={initial?.drinkFrequency ?? ""} className={inputClass}>
          <option value="" disabled>선택</option>
          {DRINK_FREQUENCY_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </Field>
      <Field label="종교" error={errors.religion}>
        <select name="religion" required defaultValue={initial?.religion ?? ""} className={inputClass}>
          <option value="" disabled>선택</option>
          {RELIGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
      <Field label={`취미 (1~${LIMITS.HOBBY_MAX_COUNT}개)`} error={errors.hobbies}>
        <MultiChips name="hobbies" options={HOBBY_OPTIONS} value={hobbies} onChange={onHobbies} max={LIMITS.HOBBY_MAX_COUNT} />
      </Field>
      {/* 학력·연봉·자산·자차·자가를 적기 전에 공개 여부와 운영진 사용 안내를 먼저 보여 준다(비공개로 둘 수 있다는 걸 알아야 사실대로 적는다). */}
      <VisibilityFields defaultValue={initial?.publicFields ?? []} />
      <Field label="학력" error={errors.educationLevel}>
        <LevelRadios name="educationLevel" options={EDUCATION_OPTIONS} defaultValue={initial?.educationLevel} />
      </Field>
      <Field label="연봉" error={errors.incomeLevel} hint="세전 기준, 대략적인 구간이면 충분해요.">
        <LevelRadios name="incomeLevel" options={INCOME_OPTIONS} defaultValue={initial?.incomeLevel} />
      </Field>
      <Field label="자산 규모" error={errors.assetLevel} hint="예금·부동산 등을 합친 대략적인 구간이에요.">
        <LevelRadios name="assetLevel" options={ASSET_OPTIONS} defaultValue={initial?.assetLevel} />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="자차" error={errors.hasCar}>
          <PairRadios name="hasCar" options={HAS_OPTIONS} defaultValue={initial ? yesNo(initial.hasCar) : undefined} />
        </Field>
        <Field label="자가" error={errors.ownsHome}>
          <PairRadios name="ownsHome" options={HAS_OPTIONS} defaultValue={initial ? yesNo(initial.ownsHome) : undefined} />
        </Field>
      </div>
      <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-500">
        정확하게 적을수록 서로 실망 없는 만남이 돼요.
      </p>
    </>
  );
}

/** 나를 소개해 주세요 구역(소개 세 문항, PROFILE_TEXT_FIELDS). */
export function SignupIntroFields({ errors, initial }: { errors: Errors; initial?: ReapplyInitial }) {
  return (
    <>
      <div className="flex flex-col gap-2 rounded-2xl bg-brand-50 px-4 py-4 text-sm leading-relaxed text-zinc-700">
        <p className="font-bold text-brand-700">💌 진심이 담긴 소개가 마음을 움직여요</p>
        <p>
          정성껏 쓴 프로필일수록 상대가 OK 할 확률이 높아요. 짧은 한 줄보다, 나를 처음 만나는 분에게 건네는 편지처럼 적어 주세요.
        </p>
        <ul className="flex flex-col gap-1 text-[13px] text-zinc-600">
          <li>• 평소 하루는 어떻게 보내나요? 주말엔 무엇을 하나요?</li>
          <li>• 주변에서 듣는 나의 장점, 나만의 작은 습관</li>
          <li>• 연애에서 소중하게 여기는 것, 함께 해 보고 싶은 일</li>
        </ul>
      </div>
      {PROFILE_TEXT_FIELDS.map((field) => (
        <Field key={field.key} label={field.label} error={errors[field.key]} hint={`${LIMITS.TEXT_MIN}자 이상. ${field.hint}`}>
          <textarea
            name={field.key}
            rows={field.rows}
            maxLength={LIMITS.TEXT_MAX}
            defaultValue={initial?.[field.key]}
            placeholder={field.placeholder}
            className={inputClass}
          />
        </Field>
      ))}
    </>
  );
}
