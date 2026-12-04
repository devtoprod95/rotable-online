import { ORDER_KIND, ORDER_KIND_LABEL } from "@/features/payment/domain/payment";
import { formatDateTime } from "@/shared/lib/format-date";
import type { GrantRow } from "@/features/payment/server/repository";

/** 한 회원의 지급 내역(최근 순). 회원 상세의 지급 카드가 쓴다. */
export function GrantHistory({ grants }: { grants: GrantRow[] }) {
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
                  {ORDER_KIND_LABEL[g.kind]}
                  {g.kind === ORDER_KIND.PLAN ? ` · ${g.planName}${g.pickCount > 0 ? ` + 선호 조건 ${g.pickCount}개` : ""}` : ` ${g.quantity}장`}
                </span>
                <span className="badge bg-azure-lt ms-2">{g.reason}</span>
              </div>
              <div className="text-secondary small ms-auto text-nowrap">{g.adminName ?? "시스템"} · {formatDateTime(g.createdAt)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
