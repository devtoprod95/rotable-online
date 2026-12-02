"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type MouseEvent } from "react";
import { ErrorBanner, Field, Section, chipClass, inputClass, primaryButtonClass } from "@/components/form-ui";
import { MultiChips } from "@/components/MultiChips";
import { PhoneInput } from "@/components/PhoneInput";
import { PhotoPicker, type PickedPhoto } from "@/components/PhotoPicker";
import { RangeSlider, type Range } from "@/components/RangeSlider";
import { fillDummyFields, makeDummyPhoto } from "@/components/signup-dummy";
import {
  DRINK_FREQUENCY_OPTIONS,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  LIMITS,
  MBTI_OPTIONS,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
} from "@/domain/member-options";

const radioClass = chipClass.replace("rounded-full", "rounded-2xl") + " gap-2 px-4 py-3 text-base";

export function SignupForm() {
  const router                           = useRouter();
  const [facePhotos, setFacePhotos]         = useState<PickedPhoto[]>([]);
  const [stylePhotos, setStylePhotos]       = useState<PickedPhoto[]>([]);
  const [errors, setErrors]                 = useState<Record<string, string>>({});
  const [message, setMessage]               = useState<string | null>(null);
  const [pending, setPending]               = useState(false);
  const [hobbies, setHobbies]               = useState<string[]>([]);
  const [prefRegions, setPrefRegions]       = useState<string[]>([]);
  const [prefReligions, setPrefReligions]   = useState<string[]>([]);
  const [ageRange, setAgeRange]             = useState<Range>([LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX]);
  const [heightRange, setHeightRange]       = useState<Range>([LIMITS.PREF_HEIGHT_MIN, LIMITS.PREF_HEIGHT_MAX]);

  /** 로컬(개발 서버)에서만 쓰는 테스트용 채우기. 운영 빌드에서는 버튼이 나오지 않는다. */
  const isLocal = process.env.NODE_ENV !== "production";

  async function fillDummy(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    if (!form) {
      return;
    }

    const values = fillDummyFields(form);
    setHobbies(values.hobbies);
    setPrefRegions(values.prefRegions);
    setPrefReligions(values.prefReligions);
    setAgeRange(values.ageRange);
    setHeightRange(values.heightRange);
    setErrors({});
    setMessage(null);

    const faces  = await Promise.all([1, 2].map((n) => makeDummyPhoto(`FACE ${n}`)));
    const styles = await Promise.all([1, 2, 3].map((n) => makeDummyPhoto(`STYLE ${n}`)));
    setFacePhotos(faces);
    setStylePhotos(styles);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setErrors({});

    const clientErrors: Record<string, string> = {};
    if (hobbies.length < 1) {
      clientErrors.hobbies = "취미를 1개 이상 선택해 주세요.";
    }
    if (facePhotos.length !== LIMITS.FACE_PHOTO_COUNT) {
      clientErrors.facePhotos = `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장을 올려 주세요.`;
    }
    if (stylePhotos.length < LIMITS.STYLE_PHOTO_MIN) {
      clientErrors.stylePhotos = `스타일 사진을 ${LIMITS.STYLE_PHOTO_MIN}장 이상 올려 주세요.`;
    }
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setMessage(Object.values(clientErrors)[0]);

      return;
    }

    const form = new FormData(event.currentTarget);
    facePhotos.forEach((p, i) => form.append("facePhotos", p.blob, `face-${i + 1}.jpg`));
    stylePhotos.forEach((p, i) => form.append("stylePhotos", p.blob, `style-${i + 1}.jpg`));

    setPending(true);
    try {
      const res  = await fetch("/api/auth/signup", { method: "POST", body: form });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setErrors(json?.data?.errors ?? {});
        setMessage(json?.message ?? "가입에 실패했습니다.");
        window.scrollTo({ top: 0, behavior: "smooth" });

        return;
      }

      router.replace("/home");
      router.refresh();
    } catch {
      setMessage("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {isLocal ? (
        <button
          type="button"
          onClick={fillDummy}
          className="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-700"
        >
          🧪 테스트 데이터 채우기 (로컬 전용)
        </button>
      ) : null}
      <ErrorBanner message={message} />

      <Section step={1} title="계정" description="휴대폰 번호가 로그인 ID 입니다.">
        <Field label="휴대폰 번호" error={errors.phone} hint="숫자만 입력해 주세요. (- 없이)">
          <PhoneInput />
        </Field>
        <Field label="비밀번호" error={errors.password} hint={`영문과 숫자를 포함해 ${LIMITS.PASSWORD_MIN}자 이상`}>
          <input name="password" type="password" autoComplete="new-password" required className={inputClass} />
        </Field>
        <Field label="비밀번호 확인" error={errors.passwordConfirm}>
          <input name="passwordConfirm" type="password" autoComplete="new-password" required className={inputClass} />
        </Field>
      </Section>

      <Section step={2} title="기본 정보">
        <Field label="성함" error={errors.name}>
          <input name="name" autoComplete="name" maxLength={LIMITS.NAME_MAX} required className={inputClass} />
        </Field>
        <Field label="성별" error={errors.gender}>
          <div className="grid grid-cols-2 gap-2">
            {GENDER_OPTIONS.map((o) => (
              <label key={o.value} className={radioClass}>
                <input type="radio" name="gender" value={o.value} required /> {o.label}
              </label>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="출생연도" error={errors.birthYear} hint={`만 ${LIMITS.ADULT_AGE}세 이상`}>
            <input name="birthYear" type="number" inputMode="numeric" placeholder="1995" min={LIMITS.MIN_BIRTH_YEAR} required className={inputClass} />
          </Field>
          <Field label="키(cm)" error={errors.height}>
            <input name="height" type="number" inputMode="numeric" placeholder="170" min={LIMITS.HEIGHT_MIN} max={LIMITS.HEIGHT_MAX} required className={inputClass} />
          </Field>
        </div>
        <Field label="직업" error={errors.job}>
          <input name="job" maxLength={LIMITS.JOB_MAX} required className={inputClass} />
        </Field>
        <Field label="거주지" error={errors.region ?? errors.regionDetail}>
          <div className="grid grid-cols-[7rem_1fr] gap-2">
            <select name="region" required defaultValue="" aria-label="시·도" className={inputClass}>
              <option value="" disabled>시·도</option>
              {REGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <input name="regionDetail" maxLength={LIMITS.REGION_DETAIL_MAX} placeholder="예) 강남구" aria-label="구·동" required className={inputClass} />
          </div>
        </Field>
        <Field label="MBTI" error={errors.mbti}>
          <select name="mbti" required defaultValue="" className={inputClass}>
            <option value="" disabled>선택</option>
            {MBTI_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="흡연" error={errors.isSmoker}>
          <div className="grid grid-cols-2 gap-2">
            <label className={radioClass}><input type="radio" name="isSmoker" value="no" required /> 비흡연</label>
            <label className={radioClass}><input type="radio" name="isSmoker" value="yes" /> 흡연</label>
          </div>
        </Field>
        <Field label="음주" error={errors.drinkFrequency}>
          <select name="drinkFrequency" required defaultValue="" className={inputClass}>
            <option value="" disabled>선택</option>
            {DRINK_FREQUENCY_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="종교" error={errors.religion}>
          <select name="religion" required defaultValue="" className={inputClass}>
            <option value="" disabled>선택</option>
            {RELIGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label={`취미 (1~${LIMITS.HOBBY_MAX_COUNT}개)`} error={errors.hobbies}>
          <MultiChips name="hobbies" options={HOBBY_OPTIONS} value={hobbies} onChange={setHobbies} max={LIMITS.HOBBY_MAX_COUNT} />
        </Field>
      </Section>

      <Section step={3} title="나를 소개해 주세요" description="소개받는 상대에게 보여요. 진솔할수록 좋아요.">
        <Field label="자기소개 (장점, 성격, 일상)" error={errors.intro} hint={`${LIMITS.TEXT_MIN}자 이상`}>
          <textarea name="intro" rows={5} maxLength={LIMITS.TEXT_MAX} required className={inputClass} />
        </Field>
        <Field label="이런 사람을 만나고 싶어요" error={errors.idealType} hint={`${LIMITS.TEXT_MIN}자 이상`}>
          <textarea name="idealType" rows={4} maxLength={LIMITS.TEXT_MAX} required className={inputClass} />
        </Field>
      </Section>

      <Section step={4} title="선호 조건" description="이 조건에 맞는 분을 골라 소개해 드려요. 상관없으면 그대로 두세요.">
        <Field label="상대의 나이 (만)" error={errors.prefAgeMin ?? errors.prefAgeMax}>
          <RangeSlider name="prefAge" min={LIMITS.PREF_AGE_MIN} max={LIMITS.PREF_AGE_MAX} unit="세" value={ageRange} defaultRange={[25, 35]} onChange={setAgeRange} />
        </Field>
        <Field label="상대의 키" error={errors.prefHeightMin ?? errors.prefHeightMax}>
          <RangeSlider name="prefHeight" min={LIMITS.PREF_HEIGHT_MIN} max={LIMITS.PREF_HEIGHT_MAX} unit="cm" value={heightRange} defaultRange={[160, 180]} onChange={setHeightRange} />
        </Field>
        <Field label="선호 지역 (여러 개 선택 가능)" error={errors.prefRegions}>
          <MultiChips name="prefRegions" options={REGION_OPTIONS} value={prefRegions} onChange={setPrefRegions} anyLabel="상관없음" />
        </Field>
        <Field label="상대의 흡연" error={errors.prefSmoker}>
          <div className="grid grid-cols-2 gap-2">
            {PREF_SMOKER_OPTIONS.map((o) => (
              <label key={o.value} className={radioClass}>
                <input type="radio" name="prefSmoker" value={o.value} defaultChecked={o.value === "any"} /> {o.label}
              </label>
            ))}
          </div>
        </Field>
        <Field label="상대의 음주" error={errors.prefDrinkMax}>
          <select name="prefDrinkMax" defaultValue="" className={inputClass}>
            <option value="">상관없음</option>
            {DRINK_FREQUENCY_OPTIONS.map((d) => <option key={d} value={d}>{d} 이하</option>)}
          </select>
        </Field>
        <Field label="선호 종교 (여러 개 선택 가능)" error={errors.prefReligions}>
          <MultiChips name="prefReligions" options={RELIGION_OPTIONS} value={prefReligions} onChange={setPrefReligions} anyLabel="상관없음" />
        </Field>
      </Section>

      <Section step={5} title="사진" description="소개받는 상대에게만 보여요. 한 장당 5MB 이하로 자동 변환돼요.">
        <Field label={`얼굴이 잘 나온 사진 ${LIMITS.FACE_PHOTO_COUNT}장`} error={errors.facePhotos}>
          <PhotoPicker photos={facePhotos} max={LIMITS.FACE_PHOTO_COUNT} onChange={setFacePhotos} />
        </Field>
        <Field label={`스타일(전신·분위기) 사진 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장`} error={errors.stylePhotos ?? errors.photos}>
          <PhotoPicker photos={stylePhotos} max={LIMITS.STYLE_PHOTO_MAX} onChange={setStylePhotos} />
        </Field>
      </Section>

      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "가입 중…" : "가입하기"}
      </button>
      <p className="text-center text-sm text-zinc-500">
        이미 회원이신가요?{" "}
        <Link href="/login" className="font-semibold text-brand-600">
          로그인
        </Link>
      </p>
    </form>
  );
}
