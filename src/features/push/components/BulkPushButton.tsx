"use client";

import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { AdminMessageModal } from "@/features/push/components/AdminMessageModal";
import type { Recipient } from "@/features/push/components/AdminMessageForm";
import { ADMIN_MESSAGE_API, ADMIN_MESSAGE_MAX_TO } from "@/features/push/domain/push-inbox";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { useSelectedIds } from "@/features/payment/components/GrantSelection";

/**
 * 회원 목록의 [알림 보내기]. 체크박스로 고른 회원(최대 ADMIN_MESSAGE_MAX_TO 명)에게 한 번에 운영진 알림을 보낸다(최고관리자). 고른 회원이 없으면 비활성이다.
 * 누르면 고른 회원의 푸시 켜짐 여부를 서버에서 읽은 뒤 모달을 연다. 보내기에 성공하면 선택을 해제한다.
 */
export function BulkPushButton() {
  const selection               = useSelectedIds();
  const [busy, setBusy]         = useState(false);
  const [list, setList]         = useState<Recipient[] | null>(null);
  const [error, setError]       = useState<string | null>(null);

  if (selection === null) {
    return null;
  }

  const count = selection.ids.length;

  async function open() {
    if (selection === null) {
      return;
    }

    if (selection.ids.length > ADMIN_MESSAGE_MAX_TO) {
      setError(`한 번에 ${ADMIN_MESSAGE_MAX_TO}명까지 보낼 수 있어요. 선택을 줄여 주세요.`);

      return;
    }

    setBusy(true);
    try {
      const res = await adminRequest<Recipient[]>(`${ADMIN_MESSAGE_API}/members?ids=${selection.ids.join(",")}`);
      if (!res.ok || (res.data ?? []).length === 0) {
        setError(res.ok ? "알림을 받을 수 있는 회원이 없어요." : res.message);

        return;
      }

      setList(res.data ?? []);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={error !== null} tone="danger" title="알림을 보낼 수 없어요" message={error} onClose={() => setError(null)} />
      <button type="button" className="btn btn-sm btn-outline-primary text-nowrap" disabled={count === 0 || busy} onClick={open} title={count === 0 ? "알림을 보낼 회원을 먼저 골라 주세요" : undefined}>
        <i className="ti ti-send me-1" aria-hidden="true" />알림 보내기{count > 0 ? ` (${count}명)` : ""}
      </button>
      {list !== null ? <AdminMessageModal recipients={list} onClose={() => setList(null)} onSent={selection.clear} /> : null}
    </>
  );
}
