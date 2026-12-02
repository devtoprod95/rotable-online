"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ErrorBanner, Field, Section, inputClass, primaryButtonClass } from "@/components/form-ui";
import { PhotoPicker, type PickedPhoto } from "@/components/PhotoPicker";
import { PriorityPicker } from "@/components/PriorityPicker";
import {
  DRINK_FREQUENCY_OPTIONS,
  GENDER_OPTIONS,
  INNER_PREFERENCE_OPTIONS,
  LIMITS,
  MBTI_OPTIONS,
  OUTER_PREFERENCE_OPTIONS,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
} from "@/domain/member-options";

const radioClass = "flex items-center gap-2 rounded-xl border border-zinc-300 px-4 py-3 text-base dark:border-zinc-700";

export function SignupForm() {
  const router                        = useRouter();
  const [facePhotos, setFacePhotos]   = useState<PickedPhoto[]>([]);
  const [stylePhotos, setStylePhotos] = useState<PickedPhoto[]>([]);
  const [errors, setErrors]           = useState<Record<string, string>>({});
  const [message, setMessage]         = useState<string | null>(null);
  const [pending, setPending]         = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setErrors({});

    const photoErrors: Record<string, string> = {};
    if (facePhotos.length !== LIMITS.FACE_PHOTO_COUNT) {
      photoErrors.facePhotos = `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장을 올려 주세요.`;
    }
    if (stylePhotos.length < LIMITS.STYLE_PHOTO_MIN) {
      photoErrors.stylePhotos = `스타일 사진을 ${LIMITS.STYLE_PHOTO_MIN}장 이상 올려 주세요.`;
    }
    if (Object.keys(photoErrors).length > 0) {
      setErrors(photoErrors);
      setMessage(Object.values(photoErrors)[0]);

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

      router.replace("/");
      router.refresh();
    } catch {
      setMessage("네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <ErrorBanner message={message} />

      <Section title="계정" description="휴대폰 번호가 로그인 ID 입니다.">
        <Field label="휴대폰 번호" error={errors.phone}>
          <input name="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="010-0000-0000" required className={inputClass} />
        </Field>
        <Field label="비밀번호" error={errors.password} hint={`영문과 숫자를 포함해 ${LIMITS.PASSWORD_MIN}자 이상`}>
          <input name="password" type="password" autoComplete="new-password" required className={inputClass} />
        </Field>
        <Field label="비밀번호 확인" error={errors.passwordConfirm}>
          <input name="passwordConfirm" type="password" autoComplete="new-password" required className={inputClass} />
        </Field>
      </Section>

      <Section title="기본 정보">
        <Field label="이름" error={errors.name}>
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
        <Field label="거주 지역" error={errors.region}>
          <select name="region" required defaultValue="" className={inputClass}>
            <option value="" disabled>선택</option>
            {REGION_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="MBTI (선택)" error={errors.mbti}>
          <select name="mbti" defaultValue="" className={inputClass}>
            <option value="">모르겠어요 / 선택 안 함</option>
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
        <Field label="취미 (선택)" error={errors.hobby}>
          <input name="hobby" maxLength={LIMITS.HOBBY_MAX} className={inputClass} />
        </Field>
      </Section>

      <Section title="나를 소개해 주세요" description="소개받는 상대에게 보여요. 진솔할수록 좋아요.">
        <Field label="자기소개 (장점, 성격, 일상)" error={errors.intro} hint={`${LIMITS.TEXT_MIN}자 이상`}>
          <textarea name="intro" rows={5} maxLength={LIMITS.TEXT_MAX} required className={inputClass} />
        </Field>
        <Field label="이런 사람을 만나고 싶어요" error={errors.idealType} hint={`${LIMITS.TEXT_MIN}자 이상`}>
          <textarea name="idealType" rows={4} maxLength={LIMITS.TEXT_MAX} required className={inputClass} />
        </Field>
      </Section>

      <Section title="선호 조건" description="소개해 드릴 때 참고해요. 비워 두면 상관없음으로 봐요.">
        <div className="grid grid-cols-2 gap-3">
          <Field label="선호 출생연도 (부터)" error={errors.prefBirthYearMin}>
            <input name="prefBirthYearMin" type="number" inputMode="numeric" placeholder="1990" className={inputClass} />
          </Field>
          <Field label="선호 출생연도 (까지)" error={errors.prefBirthYearMax}>
            <input name="prefBirthYearMax" type="number" inputMode="numeric" placeholder="1998" className={inputClass} />
          </Field>
          <Field label="선호 키 최소(cm)" error={errors.prefHeightMin}>
            <input name="prefHeightMin" type="number" inputMode="numeric" className={inputClass} />
          </Field>
          <Field label="선호 키 최대(cm)" error={errors.prefHeightMax}>
            <input name="prefHeightMax" type="number" inputMode="numeric" className={inputClass} />
          </Field>
        </div>
        <Field label="선호 지역 (여러 개 선택 가능)" error={errors.prefRegions}>
          <div className="flex flex-wrap gap-2">
            {REGION_OPTIONS.map((r) => (
              <label key={r} className="flex items-center gap-1.5 rounded-full border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">
                <input type="checkbox" name="prefRegions" value={r} /> {r}
              </label>
            ))}
          </div>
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
        <Field label="외적으로 중요한 순서" error={errors.outerPreference} hint="중요한 것부터 차례로 눌러 주세요. 선택하지 않으면 상관없음이에요.">
          <PriorityPicker name="outerPreference" options={OUTER_PREFERENCE_OPTIONS} />
        </Field>
        <Field label="내적으로 중요한 순서" error={errors.innerPreference} hint="중요한 것부터 차례로 눌러 주세요. 선택하지 않으면 상관없음이에요.">
          <PriorityPicker name="innerPreference" options={INNER_PREFERENCE_OPTIONS} />
        </Field>
      </Section>

      <Section title="사진" description="소개받는 상대에게만 보여요. 한 장당 5MB 이하로 자동 변환돼요.">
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
        <Link href="/login" className="font-medium text-rose-600">
          로그인
        </Link>
      </p>
    </form>
  );
}
