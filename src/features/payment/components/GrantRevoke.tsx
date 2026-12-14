"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { PURCHASE_KIND, type PurchaseKind } from "@/features/payment/domain/payment";

const REASON_MAX = 500;

/**
 * 지급한 매칭권·선호 조건 추가분을 되가져오는 [회수] 버튼과 모달(회원 상세의 지급 내역). 환불이 아니라서 돈은 오가지 않는다.
 * 지급 한 건에 한 번만 회수한다. 이미 쓴 매칭권이나 회원이 이미 고른 선호 조건은 서버가 막고 이유를 알려 준다.
 * summary 는 모달 위에 보여 주는 한 줄(어떤 지급인지). onDone 은 회수한 뒤 부르는 함수(회원 목록의 [상품 반환] 창이 안을 다시 불러온다).
 */
export function GrantRevoke({ id, kind, quantity, summary, onDone }: { id: number; kind: PurchaseKind; quantity: number; summary: string; onDone?: () => void }) {
  const router              = useRouter();
  const [open, setOpen]     = useState(false);
  const [busy, setBusy]     = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [count, setCount]   = useState(String(quantity));
  const [reason, setReason] = useState("");

  const unit  = kind === PURCHASE_KIND.MATCH ? "장" : "개";
  const valid = Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= quantity && reason.trim() !== "";

  function show() {
    setCount(String(quantity));
    setReason("");
    setOpen(true);
  }

  async function send() {
    setBusy(true);

    try {
      const res = await adminRequest(`/api/admin/grants/${id}/revoke`, { method: "POST", json: { quantity: Number(count), reason: reason.trim() } });

      setOpen(false);
      if (res.ok) {
        router.refresh();
        onDone?.();
      } else {
        setError(res.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-outline-danger btn-sm text-nowrap" style={{ minHeight: "2.5rem" }} onClick={show}>
        <i className="ti ti-arrow-back-up me-1" aria-hidden="true" />회수
      </button>
      <AdminAlert open={error !== null} tone="danger" title="회수할 수 없어요" message={error} onClose={() => setError(null)} />
      <AdminConfirm
        open={open}
        title={kind === PURCHASE_KIND.MATCH ? "매칭권을 회수할까요?" : "선호 조건 추가분을 회수할까요?"}
        message={
          <div className="text-start d-flex flex-column gap-3">
            <div className="text-secondary small">{summary}</div>
            <div className="text-secondary small">환불이 아니라서 돈은 오가지 않아요. 지급 한 건은 한 번만 회수할 수 있고 되돌릴 수 없어요.{kind === PURCHASE_KIND.MATCH ? " 이미 매칭에 쓴 매칭권은 회수하지 않아요." : " 회원이 이미 고른 조건 수보다 적어지면 회수할 수 없어요."}</div>
            <div>
              <label className="form-label" htmlFor={`revoke-qty-${id}`}>회수할 수량({unit}, 최대 {quantity})</label>
              <input id={`revoke-qty-${id}`} type="number" inputMode="numeric" min={1} max={quantity} className="form-control" value={count} onChange={(e) => setCount(e.target.value)} />
            </div>
            <div>
              <label className="form-label" htmlFor={`revoke-reason-${id}`}>회수 사유</label>
              <textarea id={`revoke-reason-${id}`} className="form-control" rows={3} maxLength={REASON_MAX} placeholder="예: 잘못 지급함" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </div>
        }
        confirmText={busy ? "처리 중…" : "회수"}
        danger
        busy={busy || !valid}
        onConfirm={() => void send()}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
