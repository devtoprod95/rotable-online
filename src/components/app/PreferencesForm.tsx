"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PreferenceFields, usePreferenceState } from "@/components/PreferenceFields";
import { primaryButtonClass } from "@/components/form-ui";
import { AlertModal, ConfirmModal } from "@/components/ui/Modal";
import type { ReapplyInitial } from "@/domain/member-profile-form";

/**
 * 내 정보의 선호 조건 수정(가입 화면의 선호 조건과 같은 입력). 저장하면 이미 고른 중요 조건은 비워져서,
 * 승인된 회원은 홈에서 다시 골라야 한다.
 */
export function PreferencesForm({ initial, active }: { initial: ReapplyInitial; active: boolean }) {
  const router                      = useRouter();
  const state                       = usePreferenceState(initial);
  const [errors, setErrors]         = useState<Record<string, string>>({});
  const [formData, setFormData]     = useState<FormData | null>(null); // 확인을 기다리는 제출 내용
  const [busy, setBusy]             = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [done, setDone]             = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormData(new FormData(event.currentTarget));
  }

  async function save(form: FormData) {
    setBusy(true);

    try {
      const res  = await fetch("/api/member/preferences", { method: "PUT", body: form });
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
        icon="💗"
        title="선호 조건을 저장했어요"
        message={active ? "중요하게 보는 조건은 홈에서 다시 골라 주세요." : undefined}
        onClose={() => {
          setDone(false);
          router.replace(active ? "/home" : "/me");
          router.refresh();
        }}
      />
      <ConfirmModal
        open={formData !== null}
        icon="💗"
        title="선호 조건을 저장할까요?"
        message={active ? "저장하면 이미 고른 중요 조건은 다시 골라야 해요." : undefined}
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy}
        onConfirm={() => formData && void save(formData)}
        onClose={() => setFormData(null)}
      />

      <PreferenceFields state={state} errors={errors} initial={initial} />

      <button type="submit" disabled={busy} className={primaryButtonClass}>
        저장하기
      </button>
    </form>
  );
}
