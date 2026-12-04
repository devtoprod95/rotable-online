"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

/** 기록(느린 쿼리·서버 오류)을 모두 지운다. rotable 대시보드의 로그 삭제와 같은 용도. */
export function LogClearButton({ kind, label }: { kind: "slow_query" | "error"; label: string }) {
  const router                = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState<string | null>(null);

  async function clear() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/server/logs/clear", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      if (res.ok) {
        router.refresh();
      } else {
        setError(json?.message ?? `서버에서 오류가 났어요. (${res.status})`);
      }
    } catch {
      setConfirm(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={error !== null} title="지우지 못했어요" message={error} onClose={() => setError(null)} />
      <AdminConfirm open={confirm} title={`${label} 기록을 모두 지울까요?`} message="지운 기록은 되돌릴 수 없어요." confirmText={busy ? "지우는 중…" : "모두 지우기"} danger busy={busy} onConfirm={clear} onClose={() => setConfirm(false)} />
      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setConfirm(true)}>
        <i className="ti ti-trash me-1" />
        비우기
      </button>
    </>
  );
}
