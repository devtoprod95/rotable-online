"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ConfirmModal } from "@/components/ui/Modal";

/**
 * 로그아웃 확인 모달 + 실행. 헤더 버튼과 내 정보 화면이 같은 흐름을 쓴다.
 * children 에 열기 함수를 넘겨 버튼 모양은 쓰는 곳에서 정한다.
 */
export function LogoutConfirm({ children }: { children: (open: () => void) => ReactNode }) {
  const router          = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      {children(() => setOpen(true))}
      <ConfirmModal
        open={open}
        icon="👋"
        title="로그아웃 할까요?"
        confirmText={busy ? "로그아웃 중…" : "로그아웃"}
        busy={busy}
        onConfirm={logout}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
