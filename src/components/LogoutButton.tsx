"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();

  async function onClick() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <button type="button" onClick={onClick} className="text-sm text-zinc-500 underline">
      로그아웃
    </button>
  );
}
