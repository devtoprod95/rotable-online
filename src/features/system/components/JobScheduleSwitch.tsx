"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import type { SystemJobKey } from "@/features/system/domain/system";
import { AdminAlert } from "@/shared/components/admin/AdminModal";

/** 서버에서 읽은 상태만 표시한다. 저장 후 다음 실행 시각까지 함께 갱신한다. */
export function JobScheduleSwitch({ jobKey, label, enabled }: { jobKey: SystemJobKey; label: string; enabled: boolean }) {
  const router            = useRouter();
  const [busy, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function change(next: boolean) {
    startSave(async () => {
      const res = await adminRequest(`/api/admin/server/jobs/${jobKey}/schedule`, {
        method:   "PUT",
        json:     { enabled: next },
        fallback: "자동 실행 설정을 저장하지 못했어요.",
      });

      if (!res.ok) {
        setError(res.message);
      }
      router.refresh();
    });
  }

  return (
    <>
      <label className="form-check form-switch d-inline-flex align-items-center gap-2 mb-0 text-nowrap" style={{ minHeight: "2.5rem" }}>
        <input
          type="checkbox"
          role="switch"
          aria-label={`${label} 자동 실행`}
          className="form-check-input mt-0"
          checked={enabled}
          disabled={busy}
          onChange={(event) => change(event.currentTarget.checked)}
        />
        <span className={enabled ? "fw-bold text-primary" : "text-secondary"}>{busy ? "저장 중" : enabled ? "ON" : "OFF"}</span>
      </label>
      <AdminAlert open={error !== null} tone="danger" title="자동 실행 설정을 확인해 주세요" message={error ?? ""} onClose={() => setError(null)} />
    </>
  );
}
