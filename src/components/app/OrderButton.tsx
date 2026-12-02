"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryButtonClass } from "@/components/form-ui";
import { AlertModal, ConfirmModal } from "@/components/ui/Modal";

/**
 * 이용권·매칭권 구매 버튼. 확인을 받은 뒤 주문(입금 대기)을 만들고 입금 안내 화면(/tickets/[orderId])으로 보낸다.
 * body: { kind: "plan", planId } 또는 { kind: "match", introductionId }
 */
export function OrderButton({ body, label, confirmTitle, confirmMessage }: { body: object; label: string; confirmTitle: string; confirmMessage?: string }) {
  const router                = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState<string | null>(null);

  async function order() {
    setBusy(true);

    try {
      const res  = await fetch("/api/member/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      if (!res.ok) {
        setError(json?.message ?? "주문하지 못했어요. 잠시 후 다시 시도해 주세요.");

        return;
      }

      // 예전 입금 대기 주문이 새 주문으로 대체됐으면 입금 안내 화면에서 알려 준다.
      router.push(`/tickets/${json.data.orderId}${json.data.replaced > 0 ? `?replaced=${json.data.replaced}` : ""}`);
    } catch {
      setConfirm(false);
      setError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AlertModal open={error !== null} title="주문할 수 없어요" message={error ?? ""} onClose={() => setError(null)} />
      <ConfirmModal
        open={confirm}
        icon="💳"
        title={confirmTitle}
        message={confirmMessage}
        confirmText={busy ? "처리 중…" : "계속하기"}
        busy={busy}
        onConfirm={order}
        onClose={() => setConfirm(false)}
      />
      <button type="button" onClick={() => setConfirm(true)} className={primaryButtonClass}>
        {label}
      </button>
    </>
  );
}
