"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { RefundAmountInput, parseRefundAmount } from "@/features/payment/components/RefundAmountInput";
import { PAYMENT_LIMITS } from "@/features/payment/domain/payment";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

/**
 * 매칭권 환불 버튼. 돌려준 금액과 사유를 적어야 처리된다. 실제 송금은 운영진이 하고, 여기서는 기록과 주문 상태(환불 완료)만 바꾼다.
 * refundable = 더 돌려줄 수 있는 금액(기본값으로 채운다).
 */
export function RefundButton({ orderId, summary, refundable }: { orderId: number; summary: string; refundable: number }) {
  const router              = useRouter();
  const [open, setOpen]     = useState(false);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(String(refundable));
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function send() {
    const won = parseRefundAmount(amount);
    if (reason.trim() === "" || won === null) {
      setNotice(won === null ? "돌려준 금액을 숫자로 적어 주세요. 돌려준 돈이 없으면 0원이에요." : "환불 사유를 적어 주세요.");

      return;
    }

    setBusy(true);

    try {
      const res = await adminRequest(`/api/admin/payments/${orderId}/refund`, { method: "POST", json: { reason, amount: won } });

      setOpen(false);
      if (res.ok) {
        setReason("");
        router.refresh();
      } else {
        setNotice(res.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={notice !== null} title="처리할 수 없어요" message={notice} onClose={() => setNotice(null)} />
      <AdminConfirm
        open={open}
        title="매칭권을 환불 처리할까요?"
        message={
          <span className="d-block text-start">
            <span className="d-block mb-2">{summary}</span>
            <span className="d-block text-secondary small mb-2">실제 송금은 따로 해 주세요. 처리하면 주문이 &lsquo;환불 완료&rsquo;로 바뀌고 되돌릴 수 없어요.</span>
            <RefundAmountInput value={amount} max={refundable} onChange={setAmount} />
            <textarea
              className="form-control"
              rows={3}
              maxLength={PAYMENT_LIMITS.REFUND_REASON_MAX}
              placeholder="환불 사유 (예: 상대가 탈퇴해 연결할 수 없음)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </span>
        }
        confirmText={busy ? "처리 중…" : "환불 처리"}
        danger
        busy={busy}
        onConfirm={() => void send()}
        onClose={() => setOpen(false)}
      />
      <button type="button" className="btn btn-sm btn-outline-danger text-nowrap" onClick={() => setOpen(true)}>환불</button>
    </>
  );
}
