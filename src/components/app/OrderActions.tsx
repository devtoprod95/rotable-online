"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form-ui";
import { AlertModal, ConfirmModal } from "@/components/ui/Modal";

type Dialog = "report" | "cancel" | null;

/** 입금 안내 화면의 버튼. [입금 완료]는 운영진에게 알림을 보내고, [주문 취소]는 아직 입금하지 않은 주문을 없앤다. */
export function OrderActions({ orderId }: { orderId: number }) {
  const router              = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  async function send(action: "report" | "cancel") {
    setBusy(true);

    try {
      const res  = await fetch(`/api/member/orders/${orderId}/${action}`, { method: "POST" });
      const json = await res.json().catch(() => null);

      setDialog(null);
      setNotice({ message: json?.message ?? "처리하지 못했어요. 잠시 후 다시 시도해 주세요.", ok: res.ok });
    } catch {
      setDialog(null);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <AlertModal
        open={notice !== null}
        icon={notice?.ok ? "✅" : "⚠️"}
        title={notice?.ok ? "완료했어요" : "처리할 수 없어요"}
        message={notice?.message}
        onClose={() => {
          const ok = notice?.ok;
          setNotice(null);
          if (ok) {
            router.refresh();
          }
        }}
      />
      <ConfirmModal
        open={dialog === "report"}
        icon="💰"
        title="입금을 마치셨나요?"
        message="입금 완료를 누르면 운영진에게 알림이 가요. 운영진이 입금을 확인하면 이용할 수 있어요."
        confirmText={busy ? "처리 중…" : "입금 완료"}
        busy={busy}
        onConfirm={() => send("report")}
        onClose={() => setDialog(null)}
      />
      <ConfirmModal
        open={dialog === "cancel"}
        icon="🗑️"
        title="주문을 취소할까요?"
        confirmText={busy ? "처리 중…" : "주문 취소"}
        cancelText="돌아가기"
        busy={busy}
        onConfirm={() => send("cancel")}
        onClose={() => setDialog(null)}
      />
      <button type="button" onClick={() => setDialog("report")} className={primaryButtonClass}>
        입금 완료
      </button>
      <button type="button" onClick={() => setDialog("cancel")} className={secondaryButtonClass}>
        주문 취소
      </button>
    </div>
  );
}
