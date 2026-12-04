"use client";

import { useState } from "react";
import { unsubscribeThisDevice } from "@/features/push/lib/push-client";

/** 대행 로그인을 끝내고 관리자 화면의 그 회원 상세로 돌아간다. 대행 중에 이 브라우저에서 알림을 켰다면 끊는다(회원 알림이 관리자 기기로 계속 가지 않게). */
export function ImpersonationLeaveButton({ memberId }: { memberId: number }) {
  const [busy, setBusy] = useState(false);

  async function leave() {
    setBusy(true);
    await unsubscribeThisDevice(); // 대행 세션이 살아 있을 때 먼저 지운다
    await fetch("/api/auth/impersonate-leave", { method: "POST" }).catch(() => undefined);
    window.location.href = `/admin/members/${memberId}`;
  }

  return (
    <button type="button" onClick={leave} disabled={busy} className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-zinc-900 disabled:opacity-60">
      {busy ? "나가는 중…" : "대행 종료"}
    </button>
  );
}
