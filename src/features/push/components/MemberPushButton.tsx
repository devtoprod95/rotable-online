"use client";

import { useState } from "react";
import { AdminMessageModal } from "@/features/push/components/AdminMessageModal";
import type { Recipient } from "@/features/push/components/AdminMessageForm";

/** 회원 상세의 [알림 보내기]. 페이지를 옮기지 않고 모달에서 이 회원에게 운영진 알림을 보낸다(최고관리자). */
export function MemberPushButton({ recipient }: { recipient: Recipient }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setOpen(true)}>
        <i className="ti ti-send me-1" aria-hidden="true" />
        알림 보내기
      </button>
      {open ? <AdminMessageModal recipients={[recipient]} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
