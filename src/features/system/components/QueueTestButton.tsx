"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

/** 큐에 테스트 작업을 하나 넣는다. 워커가 정상이면 잠시 후 [완료]가 1 늘어난다. */
export function QueueTestButton() {
  const router                = useRouter();
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; tone: "danger" | "success" } | null>(null);

  async function send() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/server/queue/test", { method: "POST" });
      const json = await res.json().catch(() => null);

      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, tone: res.ok ? "success" : "danger" });
      router.refresh();
    } catch {
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={notice !== null} tone={notice?.tone} title={notice?.tone === "success" ? "큐에 넣었어요" : "넣지 못했어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <button type="button" className="btn btn-sm btn-outline-primary" disabled={busy} onClick={send}>
        <i className="ti ti-send me-1" />
        테스트 작업 보내기
      </button>
    </>
  );
}
