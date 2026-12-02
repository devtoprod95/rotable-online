"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();

  async function onClick() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  return (
    <button type="button" onClick={onClick} className="text-sm font-medium text-zinc-500 underline underline-offset-4">
      로그아웃
    </button>
  );
}
