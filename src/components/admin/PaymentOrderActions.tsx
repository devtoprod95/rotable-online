"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { adminFetch } from "@/lib/admin-fetch";

type Dialog = "confirm" | "cancel" | null;

/** 주문 줄의 버튼. [입금 확인]은 이용권의 소개 수를 늘리거나 매칭권의 상대 프로필을 열어 주고, [취소]는 주문을 없앤다. */
export function PaymentOrderActions({ orderId, summary }: { orderId: number; summary: string }) {
  const router              = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function send(action: "confirm" | "cancel") {
    setBusy(true);

    try {
      const res  = await adminFetch(`/api/admin/payments/${orderId}/${action}`, { method: "POST" });
      const json = await res.json().catch(() => null);

      setDialog(null);
      if (res.ok) {
        router.refresh();
      } else {
        setNotice(json?.message ?? `서버에서 오류가 났어요. (${res.status})`);
      }
    } catch {
      setDialog(null);
      setNotice("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="btn-list flex-nowrap">
      <AdminAlert open={notice !== null} title="처리할 수 없어요" message={notice} onClose={() => setNotice(null)} />
      <AdminConfirm open={dialog === "confirm"} title="입금을 확인할까요?" message={summary} confirmText={busy ? "처리 중…" : "입금 확인"} busy={busy} onConfirm={() => send("confirm")} onClose={() => setDialog(null)} />
      <AdminConfirm open={dialog === "cancel"} title="주문을 취소할까요?" message={summary} confirmText={busy ? "처리 중…" : "주문 취소"} danger busy={busy} onConfirm={() => send("cancel")} onClose={() => setDialog(null)} />
      <button type="button" className="btn btn-sm btn-primary" onClick={() => setDialog("confirm")}>입금 확인</button>
      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setDialog("cancel")}>취소</button>
    </div>
  );
}
