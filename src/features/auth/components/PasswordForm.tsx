"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, inputClass, primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { LIMITS } from "@/features/member/domain/member-options";

/** 비밀번호 변경: 지금 비밀번호 확인 + 새 비밀번호(영문·숫자 포함 8자 이상). 확인 모달을 거쳐 저장한다. */
export function PasswordForm() {
  const router                = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext]       = useState("");
  const [again, setAgain]     = useState("");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [done, setDone]       = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (next !== again) {
      setError("새 비밀번호가 서로 달라요. 다시 확인해 주세요.");

      return;
    }

    setConfirm(true);
  }

  async function save() {
    setBusy(true);

    try {
      const res  = await fetch("/api/member/password", {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ current, next }),
      });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      if (!res.ok) {
        setError(json?.message ?? "바꾸지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      setDone(true);
    } catch {
      setConfirm(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5">
      <AlertModal open={error !== null} title="바꿀 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="🔒"
        title="비밀번호를 바꿨어요"
        onClose={() => {
          setDone(false);
          router.replace("/me");
        }}
      />
      <ConfirmModal
        open={confirm}
        icon="🔒"
        title="비밀번호를 바꿀까요?"
        confirmText={busy ? "바꾸는 중…" : "바꾸기"}
        busy={busy}
        onConfirm={save}
        onClose={() => setConfirm(false)}
      />

      <Field label="지금 비밀번호">
        <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
      </Field>
      <Field label="새 비밀번호" hint={`영문과 숫자를 포함해 ${LIMITS.PASSWORD_MIN}자 이상`}>
        <input type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
      </Field>
      <Field label="새 비밀번호 확인">
        <input type="password" autoComplete="new-password" required value={again} onChange={(e) => setAgain(e.target.value)} className={inputClass} />
      </Field>
      <button type="submit" disabled={busy} className={primaryButtonClass}>
        비밀번호 바꾸기
      </button>
    </form>
  );
}
