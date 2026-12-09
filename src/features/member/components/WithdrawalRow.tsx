"use client";

import { useState, type KeyboardEvent } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";
import { OrderStatusBadge } from "@/features/payment/components/OrderStatusBadge";
import { ORDER_KIND, ORDER_KIND_LABEL, orderPriceLabel, planCountText } from "@/features/payment/domain/payment";
import { formatDateTime } from "@/shared/lib/format-date";
import type { OrderRow } from "@/features/payment/server/repository";
import type { WithdrawalRow as Withdrawal } from "@/features/member/server/repository";

/** 주문 한 건이 무엇이었는지. 이용권은 이름·소개 수, 매칭권은 상대 이름. */
function orderContent(order: OrderRow): string {
  if (order.kind === ORDER_KIND.MATCH) {
    return `${ORDER_KIND_LABEL[order.kind]}${order.counterpart ? ` · ${order.counterpart}님` : ""}`;
  }

  return `${ORDER_KIND_LABEL[order.kind]} · ${order.planName ?? "-"} · ${planCountText({ profileCount: order.profileCount, unlimited: order.planUnlimited })}`;
}

/** 탈퇴 회원 목록의 한 행. 누르면(키보드는 Enter) 그 회원이 산 주문 목록을 모달로 보여 준다. 주문의 원본은 payment_orders 이고 여기서는 읽기만 한다. */
export function WithdrawalRow({ no, row, orders }: { no: number; row: Withdrawal; orders: OrderRow[] }) {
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
          결제 완료 {row.paidCount}건 · {row.paidAmount.toLocaleString("ko-KR")}원
          {row.refundedCount > 0 ? <div className="text-secondary small">환불 완료 {row.refundedCount}건</div> : null}
        </td>
        <td className="text-secondary">{formatDateTime(row.withdrawnAt)}</td>
        <td className="text-secondary">{formatDateTime(row.keepUntil)}</td>
      </tr>
      {open ? (
        <AdminDialog title={`${row.name === "" ? "탈퇴 회원" : row.name}님의 주문 내역`} onClose={() => setOpen(false)}>
          {orders.length === 0 ? (
            <p className="mb-0">주문한 내역이 없어요.</p>
          ) : (
            <div className="table-responsive text-start">
              <table className="table table-vcenter">
                <thead>
                  <tr>
                    <th>주문 시각</th>
                    <th>내용</th>
                    <th>금액</th>
                    <th>상태</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="text-secondary">{formatDateTime(o.createdAt)}</td>
                      <td>{orderContent(o)}</td>
                      <td>{orderPriceLabel(o)}</td>
                      <td><OrderStatusBadge status={o.status} /></td>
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
