"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PhoneInput } from "@/components/PhoneInput";
import { Field, inputClass, primaryButtonClass } from "@/components/form-ui";
import { AlertModal } from "@/components/ui/Modal";

export function LoginForm() {
  const router                = useRouter();
  const [error, setError]     = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);

    try {
      const res  = await fetch("/api/auth/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ phone: form.get("phone"), password: form.get("password") }),
      });
      const json = await res.json();

      if (!res.ok) {
        setError(json.message ?? "로그인하지 못했어요. 다시 시도해 주세요.");

        return;
      }

      router.replace("/home");
      router.refresh();
    } catch {
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5 sm:p-6">
      <AlertModal open={error !== null} title="로그인할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <Field label="휴대폰 번호">
        <PhoneInput autoComplete="username" />
      </Field>
      <Field label="비밀번호">
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "로그인 중…" : "로그인"}
      </button>
      <p className="text-center text-sm text-zinc-500">
        아직 회원이 아니신가요?{" "}
        <Link href="/signup" className="font-semibold text-brand-600">
          회원가입
        </Link>
      </p>
    </form>
  );
}
