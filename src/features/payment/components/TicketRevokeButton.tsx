"use client";

import { useState } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";
import { HeldTickets, type HeldTicket } from "@/features/payment/components/HeldTickets";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

/**
 * 회원 목록 한 줄의 [소개권 반환]. 누르면 그 회원이 가진 소개권을 불러와 창으로 보여 주고, 한 장씩 반환한다(목록·반환은 회원 상세와 같은 HeldTickets).
 * 반환하면 목록을 다시 불러온다. 결제 관리 권한이 있을 때만 그린다.
 */
export function TicketRevokeButton({ memberId, memberName }: { memberId: number; memberName: string }) {
  const [tickets, setTickets] = useState<HeldTicket[] | null>(null);
  const [open, setOpen]       = useState(false);
  const [error, setError]     = useState("");

  async function load() {
    const res = await adminRequest<HeldTicket[]>(`/api/admin/members/${memberId}/tickets`);

    if (res.ok) {
      setTickets(res.data);
      setError("");
    } else {
      setError(res.message);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-outline-danger btn-sm text-nowrap w-100" onClick={() => { setOpen(true); void load(); }}>
        <i className="ti ti-receipt-refund me-1" aria-hidden="true" />소개권 반환
      </button>
      {open ? (
        <AdminDialog title={`${memberName}님의 소개권`} onClose={() => { setOpen(false); setTickets(null); }}>
          {error !== "" ? <div className="text-danger">{error}</div> : tickets === null ? <div className="text-secondary">불러오는 중…</div> : <HeldTickets tickets={tickets} canRevoke title={false} onChanged={() => void load()} />}
        </AdminDialog>
      ) : null}
    </>
  );
}
