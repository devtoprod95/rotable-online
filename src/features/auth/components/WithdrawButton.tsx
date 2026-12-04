"use client";

import { useState } from "react";
import { inputClass } from "@/shared/components/form-ui";
import { AlertModal, ConfirmModal } from "@/shared/components/ui/Modal";
import { unsubscribeThisDevice } from "@/features/push/lib/push-client";

/**
 * 회원 탈퇴(내 정보 > 로그아웃 옆). 모든 정보가 지워져 되돌릴 수 없으므로 비밀번호를 다시 받고 한 번 더 확인한다.
 * 탈퇴가 끝나면 로그인 화면으로 이동한다.
 */
export function WithdrawButton() {
  const [open, setOpen]         = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy]         = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [done, setDone]         = useState(false);

  async function withdraw() {
    if (password === "") {
      setError("비밀번호를 입력해 주세요.");

      return;
    }

    setBusy(true);

    try {
      const res  = await fetch("/api/member/withdraw", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setError(json?.message ?? "탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      await unsubscribeThisDevice({ removeOnServer: false }); // 서버는 탈퇴할 때 모든 기기의 구독을 지웠다. 이 기기의 브라우저 구독만 끊는다
      setOpen(false);
      setDone(true);
    } catch {
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ConfirmModal
        open={open && error === null}
        icon="🥲"
        title="정말 탈퇴할까요?"
        message={
          <>
            프로필, 사진, 주문 내역 등 내 정보가 모두 지워지고 되돌릴 수 없어요. 이미 소개된 상대의 화면에는 &lsquo;탈퇴 회원&rsquo;으로만 남아요.
            <br />
            <br />
            <input
              type="password"
              autoComplete="current-password"
              placeholder="비밀번호"
              aria-label="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </>
        }
        confirmText={busy ? "처리 중…" : "탈퇴하기"}
        busy={busy}
        onConfirm={withdraw}
        onClose={() => {
          setOpen(false);
          setPassword("");
        }}
      />
      <AlertModal open={error !== null} title="탈퇴할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <AlertModal
        open={done}
        icon="👋"
        title="탈퇴했어요"
        message="그동안 이용해 주셔서 감사합니다."
        onClose={() => window.location.replace("/login")}
      />
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-medium text-zinc-400 underline underline-offset-4">
        회원 탈퇴
      </button>
    </>
  );
}
