"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Field, inputClass, primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { LIMITS } from "@/features/member/domain/member-options";
import { request } from "@/shared/lib/request";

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
      const res = await request("/api/member/password", {
        method:  "PUT",
        json:    { current, next },
        fallback: "바꾸지 못했어요. 잠시 후 다시 시도해 주세요.",
      });

      setConfirm(false);
      if (!res.ok) {
        setError(res.message);

        return;
      }

      setDone(true);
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
        message="새 비밀번호로 다시 로그인해 주세요."
        onClose={() => {
          setDone(false);
          router.replace("/login");
        }}
      />
      <ConfirmModal
        open={confirm}
        icon="🔒"
        title="비밀번호를 바꿀까요?"
        message="변경하면 모든 기기에서 로그아웃돼요."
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
