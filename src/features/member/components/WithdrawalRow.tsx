"use client";

import { useState, type KeyboardEvent } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";
import { PAY_METHOD_LABEL, PURCHASE_KIND, TICKET_STATUS, TICKET_STATUS_LABEL } from "@/features/payment/domain/payment";
import { grantProductText, won, type PaymentRow } from "@/features/payment/domain/sales";
import { formatDateTime } from "@/shared/lib/format-date";
import type { WithdrawalRow as Withdrawal } from "@/features/member/server/repository";

/** 결제 한 건의 환불. 결제 관리 화면과 같은 기준: 환불·반환한 것이 없으면 "-", 있으면 "환불 완료"(매칭권은 장수)와 돌려준 금액. */
function refundText(p: PaymentRow): string {
  if (p.refunded === 0) {
    return "-";
  }

  return `${TICKET_STATUS_LABEL[TICKET_STATUS.REFUNDED]}${p.kind === PURCHASE_KIND.MATCH ? ` ${p.refunded}장` : ""}${p.refundAmount > 0 ? ` · -${won(p.refundAmount)}` : ""}`;
}

/**
 * 탈퇴 회원 목록의 한 행. 누르면(키보드는 Enter) 그 회원의 결제 내역을 모달로 보여 준다.
 * 결제의 원본은 payment_purchases, 환불은 payment_refunds 이고 여기서는 읽기만 한다(결제 관리 화면과 같은 PaymentRow).
 * 모바일: 모달 안 표는 가로 스크롤.
 */
export function WithdrawalRow({ no, row, payments }: { no: number; row: Withdrawal; payments: PaymentRow[] }) {
  const [open, setOpen] = useState(false);

  function onKeyDown(event: KeyboardEvent<HTMLTableRowElement>) {
    if (event.key === "Enter" && event.target === event.currentTarget) {
      setOpen(true);
    }
  }

  return (
    <>
      <tr className="adm-row-link" role="button" tabIndex={0} onClick={() => setOpen(true)} onKeyDown={onKeyDown}>
        <td className="text-secondary">{no}</td>
        <td>{row.name === "" ? "-" : row.name}</td>
        <td>{row.phone}</td>
        <td>
          결제 {row.paidCount}건 · {won(row.paidAmount)}
          {row.refundedCount > 0 ? <div className="text-secondary small">환불 {row.refundedCount}건 · {won(row.refundAmount)}</div> : null}
        </td>
        <td className="text-secondary">{formatDateTime(row.withdrawnAt)}</td>
        <td className="text-secondary">{formatDateTime(row.keepUntil)}</td>
      </tr>
      {open ? (
        <AdminDialog title={`${row.name === "" ? "탈퇴 회원" : row.name}님의 결제 내역`} onClose={() => setOpen(false)}>
          {payments.length === 0 ? (
            <p className="mb-0">결제한 내역이 없어요.</p>
          ) : (
            <div className="table-responsive text-start">
              <table className="table table-vcenter">
                <thead>
                  <tr>
                    <th>결제 시각</th>
                    <th>상품</th>
                    <th>받은 금액</th>
                    <th>환불</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="text-secondary">{formatDateTime(p.createdAt)}</td>
                      <td>{grantProductText(p)}<div className="text-secondary small">{p.reason}</div></td>
                      <td>{p.amount > 0 ? `${won(p.amount)} · ${PAY_METHOD_LABEL[p.method]}` : `무료 · ${PAY_METHOD_LABEL[p.method]}`}</td>
                      <td className="text-secondary">{refundText(p)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminDialog>
      ) : null}
    </>
  );
}
