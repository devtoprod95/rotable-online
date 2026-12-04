"use client";

import { LogoutConfirm } from "@/features/auth/components/LogoutConfirm";

export function LogoutButton() {
  return (
    <LogoutConfirm>
      {(open) => (
        <button type="button" onClick={open} className="text-sm font-medium text-zinc-500 underline underline-offset-4">
          로그아웃
        </button>
      )}
    </LogoutConfirm>
  );
}
