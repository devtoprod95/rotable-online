"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { RefundAmountInput, parseRefundAmount } from "@/features/payment/components/RefundAmountInput";
import { PAYMENT_LIMITS } from "@/features/payment/domain/payment";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

/** 회원이 가진 소개권 한 장(listPlanTickets 를 화면에 넘기는 모양. 평생소개권의 남은 수 Infinity 는 JSON 으로 못 넘겨 unlimited 로 표시한다). */
export interface HeldTicket {
  orderId:   number;
  name:      string;
  total:     number;
  used:      number;
  remaining: number; // 평생소개권은 -1(무제한)
  unlimited: boolean;
  reason:    string | null;
  active:    boolean;
  refundable: number; // 이 소개권 결제에서 더 돌려줄 수 있는 금액(findRefundable). 반환 창의 기본값
}

/**
 * 회원 상세와 회원 목록([소개권 반환] 창)의 "가진 소개권" 목록. 쓰는 순서대로 보여 주고(지금 쓰는 소개권 강조), 결제 관리 권한이 있으면 한 장씩 [반환]할 수 있다.
 * 반환하면 주문이 환불 완료가 되고 그 소개권의 소개 수가 빠진다(이미 받은 소개는 그대로). 사유는 필수이고 환불 이력에 남는다.
 * 모바일: 이름·상태 배지 한 줄, 소개 수 한 줄, [반환] 버튼은 오른쪽(40px 이상).
 */
export function HeldTickets({ tickets, canRevoke, title = true, onChanged }: { tickets: HeldTicket[]; canRevoke: boolean; title?: boolean; onChanged?: () => void }) {
  const router                = useRouter();
  const [target, setTarget]   = useState<HeldTicket | null>(null);
  const [reason, setReason]   = useState("");
  const [amount, setAmount]   = useState("0");
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);
  const won                   = parseRefundAmount(amount);

  function choose(t: HeldTicket) {
    setTarget(t);
    setAmount(String(t.refundable));
  }

  async function revoke() {
    if (target === null || won === null) {
      return;
    }
    setBusy(true);
    try {
      const res = await adminRequest(`/api/admin/payments/${target.orderId}/refund`, { method: "POST", json: { reason: reason.trim(), amount: won } });

      setTarget(null);
      setNotice({ message: res.message, ok: res.ok });
      if (res.ok) {
        setReason("");
        router.refresh();
        onChanged?.();
      }
    } finally {
      setBusy(false);
    }
  }

  // 쓰는 순서: 소개 수가 정해진 소개권(받은 순) → 평생소개권
  const ordered = [...tickets].sort((a, b) => Number(a.unlimited) - Number(b.unlimited));

  return (
    <div className="mb-3 text-start">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "반환했어요" : "반환할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <AdminConfirm
        open={target !== null}
        danger
        title={`${target?.name ?? ""} 소개권을 반환할까요?`}
        message={
          <div className="text-start">
            <div className="mb-2">
              반환하면 이 소개권의 소개 수가 빠져요{target && target.used > 0 ? ` (이 소개권으로 이미 ${target.used}명 소개받았어요. 받은 소개는 그대로 남아요)` : ""}.
              주문 내역에는 환불 완료로 남아요. 실제 환불 송금은 따로 해 주세요.
            </div>
            {target ? <RefundAmountInput value={amount} max={target.refundable} onChange={setAmount} /> : null}
            <textarea rows={3} className="form-control" maxLength={PAYMENT_LIMITS.REFUND_REASON_MAX} placeholder="반환 사유 (예: 잘못 지급, 환불 요청)" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          </div>
        }
        confirmText={busy ? "처리 중…" : "반환하기"}
        busy={busy || reason.trim() === "" || won === null}
        onConfirm={revoke}
        onClose={() => setTarget(null)}
      />

      {title ? <div className="fw-bold mb-1">가진 소개권</div> : null}
      {ordered.length === 0 ? (
        <div className="text-secondary">아직 받은 소개권이 없어요.</div>
      ) : (
        <div className="list-group">
          {ordered.map((t) => (
            <div key={t.orderId} className={`list-group-item d-flex flex-wrap align-items-center gap-2${t.active ? " bg-pink-lt" : ""}`}>
              <div className="flex-fill" style={{ minWidth: 0 }}>
                <div className="d-flex flex-wrap align-items-center gap-1">
                  <span className="fw-bold">{t.name}</span>
                  <span className={`badge ${t.active ? "bg-pink text-white" : t.remaining === 0 ? "bg-secondary-lt" : "bg-azure-lt"}`}>
                    {t.active ? "사용 중" : t.remaining === 0 ? "모두 사용" : t.unlimited ? "앞 소개권 다 쓴 뒤 사용" : "대기"}
                  </span>
                  {t.reason ? <span className="badge bg-yellow-lt">{t.reason}</span> : null}
                </div>
                <div className="text-secondary small">
                  {t.unlimited ? `소개 무제한 · 이 소개권으로 ${t.used}명 받음` : `소개 ${t.remaining}/${t.total}명 남음 · ${t.used}명 받음`}
                </div>
              </div>
              {canRevoke ? (
                <button type="button" className="btn btn-outline-danger" style={{ minHeight: 40 }} onClick={() => choose(t)}>반환</button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
