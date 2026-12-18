"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { AUTO_SUSPEND_HINT } from "@/features/member/domain/member-options";
import { useSelectedIds } from "@/features/payment/components/GrantSelection";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";

export function AutoSuspendButton({ memberId, exempt, memberName }: { memberId: number; exempt: boolean; memberName?: string }) {
  const inList = memberName !== undefined;

  return (
    <AutoSuspendAction
      memberIds={[memberId]}
      target={inList ? `${memberName}님의 ` : ""}
      initialValue={!exempt}
      label={exempt ? "자동 정지 면제 해제" : "자동 정지 면제"}
      className={inList ? "btn btn-outline-primary btn-sm text-nowrap" : "btn btn-outline-primary"}
    />
  );
}

export function BulkAutoSuspendButton() {
  const selection = useSelectedIds();
  if (!selection) {
    return null;
  }

  const count = selection.ids.length;

  return (
    <AutoSuspendAction
      memberIds={selection.ids}
      target={`선택한 ${count}명의 `}
      initialValue={true}
      label={count ? `자동 정지 면제 (${count}명)` : "자동 정지 면제"}
      className="btn btn-sm btn-outline-primary"
      onBulkDone={selection.clear}
    />
  );
}

function AutoSuspendAction({ memberIds, target, initialValue, label, className, onBulkDone }: {
  memberIds:    number[];
  target:       string;
  initialValue: boolean;
  label:        string;
  className:    string;
  onBulkDone?:  () => void;
}) {
  const router              = useRouter();
  const [open, setOpen]     = useState(false);
  const [busy, setBusy]     = useState(false);
  const [exempt, setExempt] = useState(initialValue);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);

  async function change() {
    setBusy(true);
    const result = await adminRequest<{ changed: number }>("/api/admin/members/auto-suspend", {
      method: "POST",
      json:   { memberIds, exempt },
    });
    setOpen(false);
    setBusy(false);
    if (!result.ok || onBulkDone || !result.data?.changed) {
      setNotice({ ok: result.ok, message: result.message });
    }
    if (result.ok) {
      onBulkDone?.();
      router.refresh();
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={busy || memberIds.length === 0}
        onClick={() => { setExempt(initialValue); setOpen(true); }}
      >
        {label}
      </button>
      <AdminConfirm
        open={open}
        title={exempt ? `${target}자동 정지를 면제할까요?` : `${target}자동 정지 면제를 해제할까요?`}
        message={
          <>
            {onBulkDone ? (
              <div className="d-flex gap-2 mb-3" role="group" aria-label="자동 정지 면제 설정">
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    className={exempt === value ? "btn btn-primary w-100" : "btn btn-outline-primary w-100"}
                    aria-pressed={exempt === value}
                    disabled={busy}
                    onClick={() => setExempt(value)}
                  >
                    {value ? "면제 적용" : "면제 해제"}
                  </button>
                ))}
              </div>
            ) : null}
            {exempt ? AUTO_SUSPEND_HINT : "이미 기한을 넘긴 조건이 있으면 다음 예약 작업에서 정지될 수 있어요."}
          </>
        }
        confirmText={exempt ? "면제 적용" : "면제 해제"}
        busy={busy}
        onConfirm={change}
        onClose={() => { if (!busy) setOpen(false); }}
      />
      <AdminAlert
        open={notice !== null}
        tone={notice?.ok ? "success" : "danger"}
        title={notice?.ok ? "면제 설정 처리 결과" : "설정을 변경할 수 없어요"}
        message={notice?.message}
        onClose={() => setNotice(null)}
      />
    </>
  );
}
