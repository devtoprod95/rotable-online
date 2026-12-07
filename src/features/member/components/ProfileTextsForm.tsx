"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, inputClass, primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { LIMITS, PROFILE_TEXT_FIELDS } from "@/features/member/domain/member-options";
import type { ProfileTexts } from "@/features/member/domain/profile-text-form";

/** 소개 세 문항 수정. 가입 화면과 같은 문항·안내·예시(PROFILE_TEXT_FIELDS)를 쓴다. 확인 모달을 거쳐 저장하고 내 정보로 돌아간다. */
export function ProfileTextsForm({ initial }: { initial: ProfileTexts }) {
  const router                  = useRouter();
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const [formData, setFormData] = useState<FormData | null>(null); // 확인을 기다리는 제출 내용
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [done, setDone]         = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormData(new FormData(event.currentTarget));
  }

  async function save(form: FormData) {
    setBusy(true);

    try {
      const res  = await fetch("/api/member/profile-texts", { method: "PUT", body: form });
      const json = await res.json().catch(() => null);

      setFormData(null);
      if (!res.ok) {
        setErrors(json?.data?.errors ?? {});
        setError(json?.message ?? "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      setDone(true);
    } catch {
      setFormData(null);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card-soft flex flex-col gap-5 rounded-3xl bg-white p-5">
      <AlertModal open={error !== null} title="저장할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="💌"
        title="소개 글을 저장했어요"
        message="다음 소개부터 바뀐 글로 보여요."
        onClose={() => {
          setDone(false);
          router.replace("/me");
          router.refresh();
        }}
      />
      <ConfirmModal
        open={formData !== null}
        icon="💌"
        title="소개 글을 저장할까요?"
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={() => formData && void save(formData)}
        onClose={() => setFormData(null)}
      />

      <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm leading-relaxed text-zinc-700">
        소개받는 분이 가장 오래 읽는 곳이에요. 나를 처음 만나는 분에게 건네는 편지처럼, 꾸밈없이 적어 주세요.
      </p>

      {PROFILE_TEXT_FIELDS.map((field) => (
        <Field key={field.key} label={field.label} error={errors[field.key]} hint={`${LIMITS.TEXT_MIN}자 이상. ${field.hint}`}>
          <textarea name={field.key} rows={field.rows} maxLength={LIMITS.TEXT_MAX} defaultValue={initial[field.key]} placeholder={field.placeholder} className={inputClass} />
        </Field>
      ))}

      <button type="submit" disabled={busy} className={primaryButtonClass}>
        저장하기
      </button>
    </form>
  );
}
