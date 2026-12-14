"use client";

import { useState } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";
import { GrantRevoke } from "@/features/payment/components/GrantRevoke";
import { HeldTickets, type HeldTicket } from "@/features/payment/components/HeldTickets";
import { PURCHASE_KIND, PURCHASE_KIND_LABEL, type PurchaseKind } from "@/features/payment/domain/payment";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { formatDateTime } from "@/shared/lib/format-date";

/** 회수할 수 있는 지급 한 건(/api/admin/members/[id]/purchases 의 JSON. 날짜는 문자열로 온다). */
interface GrantItem {
  id:              number;
  kind:            PurchaseKind;
  quantity:        number;
  reason:          string;
  createdAt:       string;
  revokedQuantity: number | null;
}

/**
 * 회원 목록 한 줄의 [상품 반환]. 누르면 그 회원의 상품을 불러와 창으로 보여 주고 반환한다.
 * - 소개권: 한 장씩 반환(회원 상세와 같은 HeldTickets, 환불 기록 payment_refunds).
 * - 매칭권·선호 조건 추가분: 지급 한 건씩 회수(GrantRevoke, 기록 payment_revocations. 돈은 오가지 않는다).
 * 처리하면 창 안을 다시 불러온다. 결제 관리 권한이 있을 때만 그린다.
 * 모바일: 창 폭을 다 쓰고, 지급 한 줄은 내용 위·[회수] 버튼 아래로 줄바꿈한다.
 */
export function ProductRevokeButton({ memberId, memberName }: { memberId: number; memberName: string }) {
  const [tickets, setTickets] = useState<HeldTicket[] | null>(null);
  const [grants, setGrants]   = useState<GrantItem[] | null>(null);
  const [open, setOpen]       = useState(false);
  const [error, setError]     = useState("");

  async function load() {
    const [t, g] = await Promise.all([
      adminRequest<HeldTicket[]>(`/api/admin/members/${memberId}/tickets`),
      adminRequest<GrantItem[]>(`/api/admin/members/${memberId}/purchases`),
    ]);

    if (t.ok && g.ok) {
      setTickets(t.data);
      setGrants(g.data);
      setError("");
    } else {
      setError(t.ok ? g.message : t.message);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-outline-danger btn-sm text-nowrap w-100" onClick={() => { setOpen(true); void load(); }}>
        <i className="ti ti-receipt-refund me-1" aria-hidden="true" />상품 반환
      </button>
      {open ? (
        <AdminDialog title={`${memberName}님의 상품`} onClose={() => { setOpen(false); setTickets(null); setGrants(null); }}>
          {error !== "" ? (
            <div className="text-danger">{error}</div>
          ) : tickets === null || grants === null ? (
            <div className="text-secondary">불러오는 중…</div>
          ) : (
            <>
              <HeldTickets tickets={tickets} canRevoke onChanged={() => void load()} />
              <div className="text-start">
                <div className="fw-bold mb-1">지급한 매칭권·선호 조건</div>
                {grants.length === 0 ? (
                  <div className="text-secondary">지급한 내역이 없어요.</div>
                ) : (
                  <div className="list-group">
                    {grants.map((g) => (
                      <div key={g.id} className="list-group-item d-flex flex-wrap align-items-center gap-2">
                        <div className="flex-fill" style={{ minWidth: 0 }}>
                          <span className="fw-bold">{PURCHASE_KIND_LABEL[g.kind]} +{g.quantity}{g.kind === PURCHASE_KIND.MATCH ? "장" : "개"}</span>
                          <span className="badge bg-azure-lt ms-2">{g.reason}</span>
                          {g.revokedQuantity !== null ? <span className="badge bg-red-lt ms-1">{g.revokedQuantity}{g.kind === PURCHASE_KIND.MATCH ? "장" : "개"} 회수됨</span> : null}
                          <div className="text-secondary small">{formatDateTime(new Date(g.createdAt))}</div>
                        </div>
                        {g.revokedQuantity === null ? (
                          <GrantRevoke id={g.id} kind={g.kind} quantity={g.quantity} summary={`${PURCHASE_KIND_LABEL[g.kind]} +${g.quantity}${g.kind === PURCHASE_KIND.MATCH ? "장" : "개"} · ${g.reason} · ${formatDateTime(new Date(g.createdAt))}`} onDone={() => void load()} />
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </AdminDialog>
      ) : null}
    </>
  );
}
