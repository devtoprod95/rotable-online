"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

/** 예약 작업 [지금 실행]. 예약 시각과 상관없이 바로 한 번 실행한다. */
export function JobRunButton({ jobKey, label }: { jobKey: string; label: string }) {
  const router                = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ title: string; message: string; tone: "danger" | "success" } | null>(null);

  async function run() {
    setBusy(true);

    try {
      const res = await adminRequest(`/api/admin/server/jobs/${jobKey}/run`, { method: "POST" });

      setConfirm(false);
      setNotice(res.ok ? { title: "실행했어요", message: res.message, tone: "success" } : { title: "실행하지 못했어요", message: res.message, tone: "danger" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={notice !== null} tone={notice?.tone} title={notice?.title ?? ""} message={notice?.message} onClose={() => setNotice(null)} />
      <AdminConfirm open={confirm} title="지금 실행할까요?" message={`‘${label}’을(를) 바로 한 번 실행해요.`} confirmText={busy ? "실행 중…" : "지금 실행"} busy={busy} onConfirm={run} onClose={() => setConfirm(false)} />
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setConfirm(true)}>
        <i className="ti ti-player-play me-1" />
        지금 실행
      </button>
    </>
  );
}
