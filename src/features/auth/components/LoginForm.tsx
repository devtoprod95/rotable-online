"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { PhoneInput } from "@/features/member/components/PhoneInput";
import { Field, inputClass, primaryButtonClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";

export function LoginForm() {
  const router                    = useRouter();
  const [error, setError]         = useState<string | null>(null);
  const [suspended, setSuspended] = useState<{ reason: string; at: string | null } | null>(null); // 정지된 계정: 사유를 따로 보여 준다
  const [pending, setPending]     = useState(false);
  const [leaving, setLeaving]     = useState<"confirm" | "busy" | "done" | null>(null); // 정지된 회원의 탈퇴 진행 상태
  const credentials               = useRef({ phone: "", password: "" }); // 정지 안내에서 탈퇴할 때 방금 입력한 번호·비밀번호를 다시 쓴다

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);
    credentials.current = { phone: String(form.get("phone") ?? ""), password: String(form.get("password") ?? "") };

    try {
      const res  = await fetch("/api/auth/login", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ phone: form.get("phone"), password: form.get("password") }),
      });
      const json = await res.json();

      if (!res.ok) {
        if (json?.data?.suspended) {
          setSuspended(json.data.suspended);

          return;
        }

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

  /** 정지된 회원의 탈퇴. 로그인할 수 없으므로 방금 확인된 번호·비밀번호로 탈퇴한다. */
  async function leave() {
    setLeaving("busy");

    try {
      const res  = await fetch("/api/auth/withdraw", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials.current) });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setLeaving(null);
        setSuspended(null);
        setError(json?.message ?? "탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      setSuspended(null);
      setLeaving("done");
    } catch {
      setLeaving(null);
      setSuspended(null);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5 sm:p-6">
      <AlertModal open={error !== null} title="로그인할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={suspended !== null}
        icon="🚫"
        title="이용이 정지된 계정이에요"
        message={
          <span className="flex flex-col gap-3 text-left">
            <span className="block rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
              <span className="block text-xs font-bold text-red-600">정지 사유</span>
              <span className="mt-1 block text-sm font-bold text-zinc-900">{suspended?.reason}</span>
              {suspended?.at ? <span className="mt-1 block text-xs text-zinc-500">정지일 {suspended.at}</span> : null}
            </span>
            <span className="block text-sm text-zinc-600">정지에 대해 궁금한 점은 카카오톡 1:1 문의로 알려 주세요.</span>
            <span className="flex flex-col gap-2">
              <KakaoSupportButton />
              <button type="button" onClick={() => setLeaving("confirm")} className="min-h-12 w-full rounded-2xl border border-red-200 bg-white px-4 py-2 text-base font-bold text-red-600 transition hover:bg-red-50">
                회원 탈퇴
              </button>
            </span>
          </span>
        }
        onClose={() => setSuspended(null)}
      />
      <ConfirmModal
        open={leaving === "confirm" || leaving === "busy"}
        icon="⚠️"
        title="정말 탈퇴할까요?"
        message="탈퇴하면 프로필·사진·이용권 등 모든 정보가 지워지고 되돌릴 수 없어요. 같은 번호로 다시 가입할 수 있어요."
        confirmText={leaving === "busy" ? "처리 중…" : "탈퇴하기"}
        cancelText="돌아가기"
        busy={leaving === "busy"}
        onConfirm={leave}
        onClose={() => setLeaving(null)}
      />
      <AlertModal open={leaving === "done"} icon="👋" title="탈퇴했어요" message="그동안 이용해 주셔서 감사합니다." onClose={() => setLeaving(null)} />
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
