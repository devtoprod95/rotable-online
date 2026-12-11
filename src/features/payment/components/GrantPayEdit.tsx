"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { PayFields, payPayload, payValid, type PayInput } from "@/features/payment/components/PayFields";
import type { PayMethod } from "@/features/payment/domain/payment";

/**
 * 지급 한 건의 받은 금액·결제수단을 고치는 [수정] 버튼과 모달. 매출 화면의 결제 내역과 회원 상세의 지급 내역이 같이 쓴다.
 * summary 는 모달 위에 보여 주는 한 줄(누구의 어떤 지급인지). 저장하면 화면을 다시 불러 매출에 바로 반영한다.
 */
export function GrantPayEdit({ id, amount, method, summary }: { id: number; amount: number; method: PayMethod; summary: string }) {
  const router                = useRouter();
  const [open, setOpen]       = useState(false);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState<string | null>(null);
  const [pay, setPay]         = useState<PayInput>({ amount: String(amount), method });

  function show() {
    setPay({ amount: String(amount), method }); // 열 때마다 저장된 값으로 시작한다
    setOpen(true);
  }

  async function save() {
    setBusy(true);

    try {
      const res = await adminRequest(`/api/admin/grants/${id}`, { method: "PATCH", json: payPayload(pay) });

      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        setOpen(false);
        setError(res.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-outline-primary btn-sm text-nowrap" style={{ minHeight: "2.5rem" }} onClick={show}>
        <i className="ti ti-pencil me-1" aria-hidden="true" />수정
      </button>
      <AdminAlert open={error !== null} tone="danger" title="고칠 수 없어요" message={error} onClose={() => setError(null)} />
      <AdminConfirm
        open={open}
        title="받은 금액·결제수단 고치기"
        message={
          <div className="text-start d-flex flex-column gap-3">
            <div className="text-secondary small">{summary}</div>
            <PayFields value={pay} onChange={setPay} idPrefix={`edit-${id}`} />
          </div>
        }
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy || !payValid(pay)}
        onConfirm={save}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
