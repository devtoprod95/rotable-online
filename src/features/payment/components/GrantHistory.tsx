import { PURCHASE_KIND, PURCHASE_KIND_LABEL, PAY_METHOD_LABEL, purchasePriceLabel, type PayMethod } from "@/features/payment/domain/payment";
import { GrantPayEdit } from "@/features/payment/components/GrantPayEdit";
import { formatDateTime } from "@/shared/lib/format-date";
import type { PurchaseRow } from "@/features/payment/server/repository";

/** 한 회원의 지급 내역(최근 순). 회원 상세의 지급 카드가 쓴다. */
export function GrantHistory({ grants }: { grants: PurchaseRow[] }) {
  return (
    <div>
      {grants.length === 0 ? (
        <div className="text-secondary">지급한 내역이 없어요.</div>
      ) : (
        <div className="list-group list-group-flush">
          {grants.map((g) => (
            <div key={g.id} className="list-group-item px-0 d-flex flex-wrap align-items-center gap-1 gap-md-3">
              <div className="flex-fill" style={{ minWidth: 0 }}>
                <span className="fw-bold">
                  {PURCHASE_KIND_LABEL[g.kind]}
                  {g.kind === PURCHASE_KIND.PLAN ? ` · ${g.planName}` : g.kind === PURCHASE_KIND.MATCH ? ` +${g.quantity}장` : ` +${g.quantity}개`}
                </span>
                <span className="badge bg-azure-lt ms-2">{g.reason}</span>
                <span className={`badge ms-1 ${g.amount > 0 ? "bg-green-lt" : "bg-secondary-lt"}`}>{g.amount > 0 ? purchasePriceLabel(g) : PAY_METHOD_LABEL[g.method as PayMethod] ?? g.method}</span>
              </div>
              <div className="text-secondary small ms-auto text-nowrap">{g.adminName ?? "시스템"} · {formatDateTime(g.createdAt)}</div>
              <GrantPayEdit id={g.id} amount={g.amount} method={g.method as PayMethod} summary={`${PURCHASE_KIND_LABEL[g.kind]} · ${g.reason} · ${formatDateTime(g.createdAt)}`} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
