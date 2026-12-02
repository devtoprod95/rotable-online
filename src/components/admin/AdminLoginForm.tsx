"use client";

import { adminFetch } from "@/lib/admin-fetch";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AdminAlert } from "@/components/admin/AdminModal";
import { FormField } from "@/components/admin/ui";

export function AdminLoginForm() {
  const router                = useRouter();
  const [error, setError]     = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);

    try {
      const res  = await adminFetch("/api/admin/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ id: form.get("id"), password: form.get("password") }),
      });
      const json = await res.json();

      if (!res.ok) {
        setError(json.message ?? "로그인하지 못했어요. 다시 시도해 주세요.");

        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch {
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card card-md" autoComplete="off">
      <AdminAlert open={error !== null} title="로그인할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <div className="card-body">
        <h2 className="card-title text-center mb-4">관리자 로그인</h2>
        <FormField label="아이디">
          <input name="id" type="text" autoComplete="username" required className="form-control" />
        </FormField>
        <FormField label="비밀번호">
          <input name="password" type="password" autoComplete="current-password" required className="form-control" />
        </FormField>
        <div className="form-footer">
          <button type="submit" disabled={pending} className="btn btn-primary w-100">
            {pending ? "로그인 중…" : "로그인"}
          </button>
        </div>
      </div>
    </form>
  );
}
