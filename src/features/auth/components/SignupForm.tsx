"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type MouseEvent } from "react";
import { Field, PairRadios, Section, inputClass, primaryButtonClass, radioClass } from "@/shared/components/form-ui";
import { ConsentSection } from "@/features/auth/components/ConsentSection";
import { AlertModal, ConfirmModal, LoadingOverlay } from "@/shared/components/ui/Modal";
import { MultiChips } from "@/shared/components/MultiChips";
import { VisibilityFields } from "@/features/member/components/VisibilityFields";
import { PhoneInput } from "@/features/member/components/PhoneInput";
import { PhotoPicker } from "@/features/member/components/PhotoPicker";
import { PreferenceFields, usePreferenceState } from "@/features/member/components/PreferenceFields";
import { usePhotoLists, type InitialPhotoIds } from "@/features/member/components/use-photo-lists";
import { fillDummyFields, makeDummyPhoto } from "@/features/auth/components/signup-dummy";
import { findEmptyFields } from "@/features/auth/components/signup-required";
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
  fitSliderRange,
  joinAgeText,
  prefSliderRanges,
} from "@/features/member/domain/member-options";
import { CONSENT_ITEMS, REQUIRED_CONSENT_KINDS, type ConsentKind } from "@/features/auth/domain/consents";
import type { ReapplyInitial } from "@/features/member/domain/member-profile-form";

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

/** 가입 결과 안내 모달. 상황마다 제목·아이콘·버튼을 다르게 보여준다. */
interface Notice {
  kind:    "missing" | "invalid" | "duplicate" | "server" | "network";
  message: string;
}

const NOTICE_VIEW: Record<Notice["kind"], { title: string; icon: string }> = {
  missing:   { title: "조금만 더 채워 주세요",     icon: "📝" },
  invalid:   { title: "입력 내용을 확인해 주세요", icon: "✏️" },
  duplicate: { title: "이미 가입된 번호예요",      icon: "📱" },
  server:    { title: "가입을 마치지 못했어요",    icon: "⚠️" }, // 다시 등록할 때는 아래 serverTitle 로 바꿔 쓴다
  network:   { title: "연결이 불안정해요",         icon: "📶" },
};

const yesNo = (value: boolean): string => (value ? "yes" : "no");

/**
 * 회원가입 폼. mode="reapply" 면 승인 거절된 회원이 같은 항목(프로필·선호 조건·사진)을 처음부터 다시 등록하는 화면이 된다:
 * 계정·약관 동의는 건너뛰고, 기존 프로필·선호 조건·사진은 initial/initialPhotos 로 미리 채워 두며,
 * 제출하면 기존 사진 기록과 파일은 모두 지워지고 지금 목록의 사진(기존 것을 그대로 두었든 새로 올렸든)으로 바뀐다(서버 /api/member/reapply).
 */
export function SignupForm({
  mode = "signup",
  initial,
  initialPhotos,
}: {
  mode?:          "signup" | "reapply";
  initial?:       ReapplyInitial;
  initialPhotos?: InitialPhotoIds; // 기존 사진 id. 불러와서 보여 주고, 제출하면 새 사진으로 교체된다.
}) {
  const reapply                          = mode === "reapply";
  const shift                            = reapply ? -1 : 0; // 계정 구역이 없으면 구역 번호가 하나씩 당겨진다
  // 가입 조건(JOIN_AGE). 출생연도는 해마다 바뀌어 화면이 미리 그려질 때 고정되므로, 바뀌지 않는 연 나이로 안내한다(출생연도 범위는 가입 API 가 그해 기준으로 확인).
  const joinHint                         = `연 나이 ${GENDER_OPTIONS.map((o) => `${o.label} ${joinAgeText(o.value)}`).join(" · ")}`;
  const heightHint                       = GENDER_OPTIONS.flatMap((o) => (JOIN_MIN_HEIGHT[o.value] ? [`${o.label} ${JOIN_MIN_HEIGHT[o.value]}cm 이상`] : [])).join(" · ") || undefined;
  const router                           = useRouter();
  const photos                              = usePhotoLists(initialPhotos);
  const { face: facePhotos, setFace: setFacePhotos, style: stylePhotos, setStyle: setStylePhotos } = photos;
  const { idCard: idPhotos, setIdCard: setIdPhotos, job: jobPhotos, setJob: setJobPhotos }         = photos;
  const [errors, setErrors]                 = useState<Record<string, string>>({});
  const [notice, setNotice]                 = useState<Notice | null>(null);
  const [pending, setPending]               = useState(false);
  const [confirmForm, setConfirmForm]       = useState<FormData | null>(null); // 마지막 확인을 기다리는 제출 내용
  const [hobbies, setHobbies]               = useState<string[]>(initial?.hobbies ?? []);
  const [gender, setGender]                 = useState<string | null>(initial?.gender ?? null);
  const ranges                              = prefSliderRanges(gender); // 상대 성별의 가입 조건에 맞춘 선호 나이·키 범위
  const pref                                = usePreferenceState(initial, ranges);
  const [consents, setConsents]             = useState<ConsentKind[]>([]);
  const consentsOk                          = reapply || REQUIRED_CONSENT_KINDS.every((kind) => consents.includes(kind));

  // 다시 등록할 때 기존 사진을 불러와 목록에 채운다. (파일로 다시 보내므로 서버가 새 사진으로 저장하고 예전 파일을 지운다)
  useEffect(() => {
    if (photos.loadFailed) {
      setNotice({ kind: "network", message: "기존 사진을 불러오지 못했어요. 사진을 새로 올려 주세요." });
    }
  }, [photos.loadFailed]);

  /** 로컬(개발 서버)에서만 쓰는 테스트용 채우기. 운영 빌드에서는 버튼이 나오지 않는다. */
  const isLocal = process.env.NODE_ENV !== "production";

  /** 성별을 바꾸면 상대 성별이 바뀌므로 선호 나이·키를 새 범위에 맞춘다(제한 없음이었으면 새 범위 전체). */
  function changeGender(next: string) {
    const to = prefSliderRanges(next);
    pref.setAgeRange(fitSliderRange(pref.ageRange, to.age, ranges.age));
    pref.setHeightRange(fitSliderRange(pref.heightRange, to.height, ranges.height));
    setGender(next);
  }

  async function fillDummy(event: MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    if (!form) {
      return;
    }

    const values = fillDummyFields(form);
    setHobbies(values.hobbies);
    pref.setPrefRegions(values.prefRegions);
    pref.setPrefReligions(values.prefReligions);
    const dummyGender = (form.elements.namedItem("gender") as RadioNodeList | null)?.value ?? null; // 테스트 입력이 고른 성별(라디오를 코드로 바꿔 onChange 가 오지 않는다)
    const dummyRanges = prefSliderRanges(dummyGender);
    setGender(dummyGender);
    pref.setAgeRange(fitSliderRange(values.ageRange, dummyRanges.age));
    pref.setHeightRange(fitSliderRange(values.heightRange, dummyRanges.height));
    pref.setEducationRange([EDUCATION_OPTIONS[0].level, EDUCATION_OPTIONS[EDUCATION_OPTIONS.length - 1].level]);
    pref.setIncomeRange([INCOME_OPTIONS[0].level, INCOME_OPTIONS[INCOME_OPTIONS.length - 1].level]);
    pref.setAssetRange([ASSET_OPTIONS[0].level, ASSET_OPTIONS[ASSET_OPTIONS.length - 1].level]);
    setConsents(CONSENT_ITEMS.map((c) => c.kind));
    setErrors({});
    setNotice(null);

    const faces  = await Promise.all([1, 2].map((n) => makeDummyPhoto(`FACE ${n}`)));
    const styles = await Promise.all([1, 2, 3].map((n) => makeDummyPhoto(`STYLE ${n}`)));
    setFacePhotos(faces);
    setStylePhotos(styles);
    setIdPhotos([await makeDummyPhoto("ID")]);
    setJobPhotos([await makeDummyPhoto("JOB")]);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    setErrors({});

    // 비어 있는 칸을 모두 모아 어떤 항목인지 모달로 알려준다. (브라우저 기본 말풍선 대신)
    const clientErrors: Record<string, string> = {};
    const missing                              = findEmptyFields(event.currentTarget, !reapply).map((f) => {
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
    if (idPhotos.length !== LIMITS.ID_PHOTO_COUNT) {
      clientErrors.idPhotos = `신분증 사진 ${LIMITS.ID_PHOTO_COUNT}장을 올려 주세요.`;
      missing.push("신분증 사진");
    }
    if (jobPhotos.length !== LIMITS.JOB_PHOTO_COUNT) {
      clientErrors.jobPhotos = `직업 증명 사진 ${LIMITS.JOB_PHOTO_COUNT}장을 올려 주세요.`;
      missing.push("직업 증명 사진");
    }
    if (!reapply && !consentsOk) {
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
    idPhotos.forEach((p, i)    => form.append("idPhotos", p.blob, `id-${i + 1}.jpg`));
    jobPhotos.forEach((p, i)   => form.append("jobPhotos", p.blob, `job-${i + 1}.jpg`));

    // 가입·다시 등록은 서버에 저장되는 동작이라 마지막으로 한 번 더 확인한다.
    setConfirmForm(form);
  }

  async function send(form: FormData) {
    setConfirmForm(null);
    setPending(true);
    try {
      const res  = await fetch(reapply ? "/api/member/reapply" : "/api/auth/signup", { method: "POST", body: form });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        const serverErrors: Record<string, string> = json?.data?.errors ?? {};
        const lines                                = Object.values(serverErrors).map((m) => `• ${m}`);
        setErrors(serverErrors);

        if (res.status === 409 && !reapply) {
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
          🧪 테스트 데이터 채우기
        </button>
      ) : null}
      <AlertModal
        open={notice !== null && notice.kind !== "duplicate"}
        title={notice ? (reapply && notice.kind === "server" ? "요청하지 못했어요" : NOTICE_VIEW[notice.kind].title) : ""}
        icon={notice ? NOTICE_VIEW[notice.kind].icon : undefined}
        message={notice?.message ?? ""}
        onClose={() => setNotice(null)}
      />
      <ConfirmModal
        open={confirmForm !== null}
        icon={reapply ? "💌" : "✨"}
        title={reapply ? "다시 승인을 요청할까요?" : "가입을 신청할까요?"}
        message={"입력한 내용으로 가입을 신청해요. 운영진이 확인한 뒤 알려 드려요."}
        confirmText={reapply ? "요청하기" : "신청하기"}
        onConfirm={() => confirmForm && void send(confirmForm)}
        onClose={() => setConfirmForm(null)}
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

      {reapply ? (
        <section className="flex flex-col gap-2 rounded-3xl border border-brand-200 bg-white px-5 py-4 text-sm leading-relaxed text-zinc-700">
          <p className="font-bold text-zinc-900">🔄 보완해서 다시 등록해 주세요</p>
          <p>기존에 등록한 내용을 그대로 불러왔어요. 거절 사유에 맞게 고쳐 주세요. 사진은 <b>기존 사진이 모두 삭제</b>되고 지금 새로 올리는 사진으로 바뀌어요.</p>
        </section>
      ) : null}

      {/* 가입 심사 안내: 진지한 만남을 위해 운영진이 모든 프로필을 직접 확인한다는 것을 처음부터 알린다. */}
      <section className="flex flex-col gap-2 rounded-3xl border border-brand-200 bg-white px-5 py-4 text-sm leading-relaxed text-zinc-700">
        <p className="font-bold text-zinc-900">🔍 모든 프로필은 운영진이 직접 확인해요</p>
        <p>믿을 수 있는 만남을 위해 가입 후 심사를 거쳐요. 아래에 해당하면 가입이 거절될 수 있어요.</p>
        <ul className="flex flex-col gap-1 text-[13px] text-zinc-600">
          <li>• 얼굴 정면이 잘 보이지 않는 사진 (마스크·선글라스·과한 보정·뒷모습·단체 사진)</li>
          <li>• 본인이 아닌 사진이나 사실과 다른 정보</li>
          <li>• 신분증·직업 증명이 확인되지 않거나, 입력한 정보와 다른 경우</li>
          <li>• 성의 없이 짧거나 내용이 부실한 소개 글</li>
        </ul>
        <p className="text-[13px] text-zinc-500">거절되면 이유를 안내해 드리고, 보완해서 다시 신청할 수 있어요.</p>
      </section>

      {reapply ? null : (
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
      )}

      <Section step={2 + shift} title="기본 정보">
        <Field label="성함" error={errors.name}>
          <input name="name" autoComplete="name" maxLength={LIMITS.NAME_MAX} required defaultValue={initial?.name} className={inputClass} />
        </Field>
        <Field label="성별" error={errors.gender}>
          <div className="grid grid-cols-2 gap-2">
            {GENDER_OPTIONS.map((o) => (
              <label key={o.value} className={radioClass}>
                <input type="radio" name="gender" value={o.value} required defaultChecked={o.value === initial?.gender} onChange={() => changeGender(o.value)} /> {o.label}
              </label>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="출생연도" error={errors.birthYear} hint={joinHint}>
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
          <MultiChips name="hobbies" options={HOBBY_OPTIONS} value={hobbies} onChange={setHobbies} max={LIMITS.HOBBY_MAX_COUNT} />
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
      </Section>

      <Section step={3 + shift} title="나를 소개해 주세요" description="소개받는 분이 가장 오래 읽는 곳이에요. 내용이 너무 짧거나 성의 없어 보이면 가입이 거절될 수 있어요.">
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
      </Section>

      <Section step={4 + shift} title="선호 조건" description="운영진이 이 조건을 보고 어울리는 분을 직접 골라 소개해 드려요. 상관없는 항목은 그대로 두세요.">
        <PreferenceFields state={pref} errors={errors} initial={initial} ranges={ranges} />
      </Section>

      <Section step={5 + shift} title="사진" description={reapply ? "기존에 등록한 사진을 불러왔어요. 바꿀 사진은 ×로 지우고 새로 올려 주세요. 다시 등록하면 기존 사진 파일은 모두 지금 목록의 사진으로 교체돼요." : "소개받는 상대에게만 보여요. 얼굴 정면이 또렷하게 보이는 최근 사진을 올려 주세요. 정면이 보이지 않으면 가입이 거절될 수 있어요."}>
        {photos.loading ? <p className="text-sm text-zinc-500">기존 사진을 불러오는 중이에요…</p> : null}
        <Field label={`얼굴이 잘 나온 사진 ${LIMITS.FACE_PHOTO_COUNT}장`} error={errors.facePhotos}>
          <PhotoPicker photos={facePhotos} max={LIMITS.FACE_PHOTO_COUNT} onChange={setFacePhotos} />
        </Field>
        <Field label={`스타일(전신·분위기) 사진 ${LIMITS.STYLE_PHOTO_MIN}~${LIMITS.STYLE_PHOTO_MAX}장`} error={errors.stylePhotos ?? errors.photos}>
          <PhotoPicker photos={stylePhotos} max={LIMITS.STYLE_PHOTO_MAX} onChange={setStylePhotos} />
        </Field>
      </Section>

      <Section
        step={6 + shift}
        title="본인 확인 서류"
        description="진지한 만남을 위해 운영진이 직접 확인해요. 확인용으로만 쓰이고, 소개받는 상대에게는 절대 보이지 않아요."
      >
        <Field
          label="신분증 사진"
          error={errors.idPhotos}
          hint="주민등록증·운전면허증 등. 주민등록번호 뒷자리와 주소는 가리고, 얼굴·이름·생년월일만 보이게 올려 주세요."
        >
          <PhotoPicker photos={idPhotos} max={LIMITS.ID_PHOTO_COUNT} onChange={setIdPhotos} />
        </Field>
        <Field
          label="직업 증명 사진"
          error={errors.jobPhotos}
          hint="명함이나 재직증명서 등 직업을 확인할 수 있는 사진이면 돼요. 직업과 이름이 보이면 충분해요."
        >
          <PhotoPicker photos={jobPhotos} max={LIMITS.JOB_PHOTO_COUNT} onChange={setJobPhotos} />
        </Field>
        <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-500">
          🔒 가릴 곳을 가리지 않았다면 다시 올려 달라고 안내드릴 수 있어요.
        </p>
      </Section>

      {reapply ? (
        <Section step={7 + shift} title="운영진께 전할 말 (선택)" description="어떤 점을 보완했는지 알려 주시면 심사에 도움이 돼요.">
          <Field label="보완한 내용">
            <textarea name="message" rows={4} maxLength={500} placeholder="예) 얼굴이 잘 보이는 사진으로 바꿨어요. 소개 글도 구체적으로 다시 썼어요." className={inputClass} />
          </Field>
        </Section>
      ) : (
        <Section step={7} title="약관 및 개인정보 동의" description="안내를 확인하고 동의해 주세요. 필수 항목에 모두 동의해야 가입할 수 있어요.">
          <ConsentSection value={consents} onChange={setConsents} error={errors.consents} />
        </Section>
      )}

      <button type="submit" disabled={pending || photos.loading || !consentsOk} className={primaryButtonClass}>
        {pending ? (reapply ? "요청 중…" : "가입 중…") : reapply ? "다시 승인 요청하기" : "가입하기"}
      </button>
      <LoadingOverlay open={pending} message={reapply ? "승인 요청 중입니다…" : "가입 처리 중입니다…"} />
      {reapply ? null : (
        <p className="text-center text-sm text-zinc-500">
          이미 회원이신가요?{" "}
          <Link href="/login" className="font-semibold text-brand-600">
            로그인
          </Link>
        </p>
      )}
    </form>
  );
}
