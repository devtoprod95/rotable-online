"use client";

import { useState } from "react";

/** 대행 로그인을 끝내고 관리자 화면의 그 회원 상세로 돌아간다. */
export function ImpersonationLeaveButton({ memberId }: { memberId: number }) {
  const [busy, setBusy] = useState(false);

  async function leave() {
    setBusy(true);
    await fetch("/api/auth/impersonate-leave", { method: "POST" }).catch(() => undefined);
    window.location.href = `/admin/members/${memberId}`;
  }

  return (
    <button type="button" onClick={leave} disabled={busy} className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-zinc-900 disabled:opacity-60">
      {busy ? "나가는 중…" : "대행 종료"}
    </button>
  );
}
