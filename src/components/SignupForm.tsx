"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type MouseEvent } from "react";
import { Field, Section, chipClass, inputClass, primaryButtonClass } from "@/components/form-ui";
import { ConsentSection } from "@/components/ConsentSection";
import { AlertModal, ConfirmModal } from "@/components/ui/Modal";
import { MultiChips } from "@/components/MultiChips";
import { PhoneInput } from "@/components/PhoneInput";
import { PhotoPicker, type PickedPhoto } from "@/components/PhotoPicker";
import { RangeSlider, type Range } from "@/components/RangeSlider";
import { fillDummyFields, makeDummyPhoto } from "@/components/signup-dummy";
import { findEmptyFields } from "@/components/signup-required";
import {
  ASSET_OPTIONS,
  DRINK_FREQUENCY_OPTIONS,
  EDUCATION_OPTIONS,
  HAS_OPTIONS,
  INCOME_OPTIONS,
  PREF_REQUIRED_OPTIONS,
  levelLabel,
  type LevelOption,
  GENDER_OPTIONS,
  HOBBY_OPTIONS,
  LIMITS,
  MBTI_OPTIONS,
  PREF_SMOKER_OPTIONS,
  REGION_OPTIONS,
  RELIGION_OPTIONS,
} from "@/domain/member-options";
import { CONSENT_ITEMS, REQUIRED_CONSENT_KINDS, type ConsentKind } from "@/domain/consents";

const radioClass = chipClass.replace("rounded-full", "rounded-2xl") + " gap-2 px-4 py-3 text-base";

/** 순서 있는 선택지(학력·연봉·자산)를 라디오로 보여준다. 값은 level. */
function LevelRadios({ name, options }: { name: string; options: LevelOption[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <label key={o.level} className={radioClass + " text-sm"}>
          <input type="radio" name={name} value={o.level} /> {o.label}
        </label>
      ))}
    </div>
  );
}

/** 두 가지 중 하나를 고르는 라디오(자차·자가, 선호 조건의 상관없음/있는 분만). */
function PairRadios({ name, options, defaultValue }: { name: string; options: readonly { value: string; label: string }[]; defaultValue?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => (
        <label key={o.value} className={radioClass}>
          <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} /> {o.label}
        </label>
      ))}
    </div>
  );
}

/** 가입 결과 안내 모달. 상황마다 제목·아이콘·버튼을 다르게 보여준다. */
interface Notice {
  kind:    "missing" | "invalid" | "duplicate" | "server" | "network";
  message: string;
}

const NOTICE_VIEW: Record<Notice["kind"], { title: string; icon: string }> = {
  missing:   { title: "조금만 더 채워 주세요",     icon: "📝" },
  invalid:   { title: "입력 내용을 확인해 주세요", icon: "✏️" },
  duplicate: { title: "이미 가입된 번호예요",      icon: "📱" },
  server:    { title: "가입을 마치지 못했어요",    icon: "⚠️" },
  network:   { title: "연결이 불안정해요",         icon: "📶" },
};

const levelRange = (options: LevelOption[]): Range => [options[0].level, options[options.length - 1].level];

export function SignupForm() {
  const router                           = useRouter();
  const [facePhotos, setFacePhotos]         = useState<PickedPhoto[]>([]);
  const [stylePhotos, setStylePhotos]       = useState<PickedPhoto[]>([]);
  const [errors, setErrors]                 = useState<Record<string, string>>({});
  const [notice, setNotice]                 = useState<Notice | null>(null);
  const [pending, setPending]               = useState(false);
  const [hobbies, setHobbies]               = useState<string[]>([]);
  const [prefRegions, setPrefRegions]       = useState<string[]>([]);
  const [prefReligions, setPrefReligions]   = useState<string[]>([]);
  const [ageRange, setAgeRange]             = useState<Range>([LIMITS.PREF_AGE_MIN, LIMITS.PREF_AGE_MAX]);
  const [heightRange, setHeightRange]       = useState<Range>([LIMITS.PREF_HEIGHT_MIN, LIMITS.PREF_HEIGHT_MAX]);
  const [educationRange, setEducationRange] = useState<Range>(levelRange(EDUCATION_OPTIONS));
  const [incomeRange, setIncomeRange]       = useState<Range>(levelRange(INCOME_OPTIONS));
  const [assetRange, setAssetRange]         = useState<Range>(levelRange(ASSET_OPTIONS));
  const [consents, setConsents]             = useState<ConsentKind[]>([]);
  const consentsOk                          = REQUIRED_CONSENT_KINDS.every((kind) => consents.includes(kind));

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
    setEducationRange(levelRange(EDUCATION_OPTIONS));
    setIncomeRange(levelRange(INCOME_OPTIONS));
    setAssetRange(levelRange(ASSET_OPTIONS));
    setConsents(CONSENT_ITEMS.map((c) => c.kind));
    setErrors({});
    setNotice(null);

    const faces  = await Promise.all([1, 2].map((n) => makeDummyPhoto(`FACE ${n}`)));
    const styles = await Promise.all([1, 2, 3].map((n) => makeDummyPhoto(`STYLE ${n}`)));
    setFacePhotos(faces);
    setStylePhotos(styles);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setErrors({});

    // 비어 있는 칸을 모두 모아 어떤 항목인지 모달로 알려준다. (브라우저 기본 말풍선 대신)
    const clientErrors: Record<string, string> = {};
    const missing                              = findEmptyFields(event.currentTarget).map((f) => {
      clientErrors[f.name] = `${f.label}을(를) 입력해 주세요.`;

      return f.label;
    });
    if (hobbies.length < 1) {
      clientErrors.hobbies = "취미를 1개 이상 선택해 주세요.";
      missing.push("취미");
    }
    if (facePhotos.length !== LIMITS.FACE_PHOTO_COUNT) {
      clientErrors.facePhotos = `얼굴이 나오는 사진 ${LIMITS.FACE_PHOTO_COUNT}장을 올려 주세요.`;
      missing.push(`얼굴 사진 ${LIMITS.FACE_PHOTO_COUNT}장`);
    }
    if (stylePhotos.length < LIMITS.STYLE_PHOTO_MIN) {
      clientErrors.stylePhotos = `스타일 사진을 ${LIMITS.STYLE_PHOTO_MIN}장 이상 올려 주세요.`;
      missing.push(`스타일 사진 ${LIMITS.STYLE_PHOTO_MIN}장 이상`);
    }
    if (!consentsOk) {
      clientErrors.consents = "필수 항목에 모두 동의해 주세요.";
      missing.push("필수 약관 동의");
    }
    if (missing.length > 0) {
      setErrors(clientErrors);
      setNotice({ kind: "missing", message: `아래 항목을 채워 주세요.\n\n${missing.map((m) => `• ${m}`).join("\n")}` });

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
        const serverErrors: Record<string, string> = json?.data?.errors ?? {};
        const lines                                = Object.values(serverErrors).map((m) => `• ${m}`);
        setErrors(serverErrors);

        if (res.status === 409) {
          setNotice({ kind: "duplicate", message: "이 휴대폰 번호로 가입한 계정이 있어요.\n로그인해서 이어서 이용해 주세요." });
        } else if (lines.length > 0) {
          setNotice({ kind: "invalid", message: `아래 내용을 확인해 주세요.\n\n${lines.join("\n")}` });
        } else if (res.status === 400) {
          setNotice({ kind: "invalid", message: json?.message ?? "입력한 내용을 다시 확인해 주세요." });
        } else {
          setNotice({ kind: "server", message: "잠시 문제가 생겼어요. 입력한 내용은 그대로 있으니 잠시 후 다시 시도해 주세요." });
        }

        return;
      }

      router.replace("/home");
      router.refresh();
    } catch {
      setNotice({ kind: "network", message: "인터넷 연결을 확인하고 다시 시도해 주세요. 입력한 내용은 그대로 있어요." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {isLocal ? (
        <button
          type="button"
          onClick={fillDummy}
          className="rounded-2xl border-2 border-dashed border-amber-400 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-700"
        >
          🧪 테스트 데이터 채우기 (로컬 전용)
        </button>
      ) : null}
      <AlertModal
        open={notice !== null && notice.kind !== "duplicate"}
        title={notice ? NOTICE_VIEW[notice.kind].title : ""}
        icon={notice ? NOTICE_VIEW[notice.kind].icon : undefined}
        message={notice?.message ?? ""}
        onClose={() => setNotice(null)}
      />
      <ConfirmModal
        open={notice?.kind === "duplicate"}
        title={NOTICE_VIEW.duplicate.title}
        icon={NOTICE_VIEW.duplicate.icon}
        message={notice?.message ?? ""}
        confirmText="로그인하기"
        cancelText="닫기"
        onConfirm={() => router.push("/login")}
        onClose={() => setNotice(null)}
      />

      {/* 가입 심사 안내: 진지한 만남을 위해 운영진이 모든 프로필을 직접 확인한다는 것을 처음부터 알린다. */}
      <section className="flex flex-col gap-2 rounded-3xl border border-brand-200 bg-white px-5 py-4 text-sm leading-relaxed text-zinc-700">
        <p className="font-bold text-zinc-900">🔍 모든 프로필은 운영진이 직접 확인해요</p>
        <p>믿을 수 있는 만남을 위해 가입 후 심사를 거쳐요. 아래에 해당하면 가입이 거절될 수 있어요.</p>
        <ul className="flex flex-col gap-1 text-[13px] text-zinc-600">
          <li>• 얼굴 정면이 잘 보이지 않는 사진 (마스크·선글라스·과한 보정·뒷모습·단체 사진)</li>
          <li>• 본인이 아닌 사진이나 사실과 다른 정보</li>
          <li>• 성의 없이 짧거나 내용이 부실한 자기소개</li>
        </ul>
        <p className="text-[13px] text-zinc-500">거절되면 이유를 안내해 드리고, 보완해서 다시 신청할 수 있어요.</p>
      </section>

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
        <Field label="학력" error={errors.educationLevel}>
          <LevelRadios name="educationLevel" options={EDUCATION_OPTIONS} />
        </Field>
        <Field label="연봉" error={errors.incomeLevel} hint="세전 기준, 대략적인 구간이면 충분해요.">
          <LevelRadios name="incomeLevel" options={INCOME_OPTIONS} />
        </Field>
        <Field label="자산 규모" error={errors.assetLevel} hint="예금·부동산 등을 합친 대략적인 구간이에요.">
          <LevelRadios name="assetLevel" options={ASSET_OPTIONS} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="자차" error={errors.hasCar}>
            <PairRadios name="hasCar" options={HAS_OPTIONS} />
          </Field>
          <Field label="자가" error={errors.ownsHome}>
            <PairRadios name="ownsHome" options={HAS_OPTIONS} />
          </Field>
        </div>
        <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-500">
          🔒 학력·연봉·자산·자차·자가는 어울리는 분을 찾는 데에만 써요. 정확하게 적을수록 서로 실망 없는 만남이 돼요.
        </p>
      </Section>

      <Section step={3} title="나를 소개해 주세요" description="소개받는 분이 가장 오래 읽는 곳이에요. 내용이 너무 짧거나 성의 없어 보이면 가입이 거절될 수 있어요.">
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
        <Field label="자기소개" error={errors.intro} hint={`${LIMITS.TEXT_MIN}자 이상. 꾸밈없이, 나다운 말투로 적어 주세요.`}>
          <textarea
            name="intro"
            rows={6}
            maxLength={LIMITS.TEXT_MAX}
            placeholder="예) 평일엔 병원에서 일하고, 주말엔 동네 빵집을 찾아다니는 걸 좋아해요. 친구들은 저를 '잘 들어주는 사람'이라고 해요. 소소한 하루를 함께 나눌 수 있는 분을 만나고 싶어요."
            className={inputClass}
          />
        </Field>
        <Field label="이런 사람을 만나고 싶어요" error={errors.idealType} hint={`${LIMITS.TEXT_MIN}자 이상. 조건보다 함께하고 싶은 모습을 적으면 좋아요.`}>
          <textarea
            name="idealType"
            rows={4}
            maxLength={LIMITS.TEXT_MAX}
            placeholder="예) 대화가 잘 통하고, 서로의 일을 응원해 줄 수 있는 분이면 좋겠어요."
            className={inputClass}
          />
        </Field>
      </Section>

      <Section step={4} title="선호 조건" description="운영진이 이 조건을 보고 어울리는 분을 직접 골라 소개해 드려요. 상관없는 항목은 그대로 두세요.">
        {/* 중요도가 높은 조건부터 위에 둔다: 나이 > 지역 > 키 > 흡연 > 종교 > 학력 > 연봉 > 음주 > 자산 > 자차·자가 */}
        <Field label="상대의 나이" error={errors.prefAgeMin ?? errors.prefAgeMax}>
          <RangeSlider name="prefAge" min={LIMITS.PREF_AGE_MIN} max={LIMITS.PREF_AGE_MAX} unit="세" value={ageRange} defaultRange={[25, 35]} onChange={setAgeRange} />
        </Field>
        <Field label="선호 지역 (여러 개 선택 가능)" error={errors.prefRegions}>
          <MultiChips name="prefRegions" options={REGION_OPTIONS} value={prefRegions} onChange={setPrefRegions} anyLabel="상관없음" />
        </Field>
        <Field label="상대의 키" error={errors.prefHeightMin ?? errors.prefHeightMax}>
          <RangeSlider name="prefHeight" min={LIMITS.PREF_HEIGHT_MIN} max={LIMITS.PREF_HEIGHT_MAX} unit="cm" value={heightRange} defaultRange={[160, 180]} onChange={setHeightRange} />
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
        <Field label="선호 종교 (여러 개 선택 가능)" error={errors.prefReligions}>
          <MultiChips name="prefReligions" options={RELIGION_OPTIONS} value={prefReligions} onChange={setPrefReligions} anyLabel="상관없음" />
        </Field>
        <Field label="상대의 학력" error={errors.prefEducationMin}>
          <RangeSlider
            name="prefEducation"
            min={EDUCATION_OPTIONS[0].level}
            max={EDUCATION_OPTIONS[EDUCATION_OPTIONS.length - 1].level}
            format={(n) => levelLabel(EDUCATION_OPTIONS, n)}
            value={educationRange}
            defaultRange={[3, 4]}
            onChange={setEducationRange}
          />
        </Field>
        <Field label="상대의 연봉" error={errors.prefIncomeMin}>
          <RangeSlider
            name="prefIncome"
            min={INCOME_OPTIONS[0].level}
            max={INCOME_OPTIONS[INCOME_OPTIONS.length - 1].level}
            format={(n) => levelLabel(INCOME_OPTIONS, n)}
            value={incomeRange}
            defaultRange={[2, 5]}
            onChange={setIncomeRange}
          />
        </Field>
        <Field label="상대의 음주" error={errors.prefDrinkMax}>
          <select name="prefDrinkMax" defaultValue="" className={inputClass}>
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
            value={assetRange}
            defaultRange={[2, 5]}
            onChange={setAssetRange}
          />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="상대의 자차">
            <PairRadios name="prefCar" options={PREF_REQUIRED_OPTIONS} defaultValue="any" />
          </Field>
          <Field label="상대의 자가">
            <PairRadios name="prefHome" options={PREF_REQUIRED_OPTIONS} defaultValue="any" />
          </Field>
        </div>
      </Section>

      <Section step={5} title="사진" description="소개받는 상대에게만 보여요. 얼굴 정면이 또렷하게 보이는 최근 사진을 올려 주세요. 정면이 보이지 않으면 가입이 거절될 수 있어요.">
        <Field label={`얼굴이 잘 나온 사진 ${LIMITS.FACE_PHOTO_COUNT}장`} error={errors.facePhotos}>
          <PhotoPicker photos={facePhotos} max={LIMITS.FACE_PHOTO_COUNT} onChange={setFacePhotos} />
        </Field>
        <Field label={`스타일(전신·분위기) 사진 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장`} error={errors.stylePhotos ?? errors.photos}>
          <PhotoPicker photos={stylePhotos} max={LIMITS.STYLE_PHOTO_MAX} onChange={setStylePhotos} />
        </Field>
      </Section>

      <Section step={6} title="약관 및 개인정보 동의" description="안내를 확인하고 동의해 주세요. 필수 항목에 모두 동의해야 가입할 수 있어요.">
        <ConsentSection value={consents} onChange={setConsents} error={errors.consents} />
      </Section>

      <button type="submit" disabled={pending || !consentsOk} className={primaryButtonClass}>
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
