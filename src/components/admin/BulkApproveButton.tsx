"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { AdminAlert } from "@/components/admin/AdminModal";
import { ApproveGrantFields, approveGrantPayload, approveGrantValid, EMPTY_APPROVE_GRANT, type ApproveGrant } from "@/components/admin/ApproveGrantFields";
import type { GrantPlan } from "@/components/admin/GrantForm";
import { useSelectedIds } from "@/components/admin/GrantSelection";
import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { adminFetch } from "@/lib/admin-fetch";

/**
 * 회원 목록의 [일괄 승인]. 고른 회원 중 심사 대기인 회원을 같은 선호 조건 기본 개수로 한 번에 승인한다(심사 대기가 아닌 회원은 서버가 건너뛴다).
 * openEventDefault 는 결제 설정의 오픈 기념 이벤트 기본값이다. 고른 회원이 없으면 비활성이다.
 */
export function BulkApproveButton({ openEventDefault, plans }: { openEventDefault: boolean; plans: GrantPlan[] }) {
  const router                = useRouter();
  const selection             = useSelectedIds();
  const [open, setOpen]       = useState(false);
  const [limit, setLimit]     = useState(String(PREF_PICK_LIMIT.DEFAULT));
  const [event, setEvent]     = useState(openEventDefault);
  const [grant, setGrant]     = useState<ApproveGrant>(EMPTY_APPROVE_GRANT);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  if (selection === null) {
    return null;
  }

  const count = selection.ids.length;
  const valid = Number.isInteger(Number(limit)) && Number(limit) >= PREF_PICK_LIMIT.MIN && Number(limit) <= PREF_PICK_LIMIT.MAX && approveGrantValid(grant);

  async function approve() {
    if (selection === null) {
      return;
    }

    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/members/approve", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ memberIds: selection.ids, limit: Number(limit), openEvent: event, grant: approveGrantPayload(grant) ?? undefined }),
      });
      const json = await res.json().catch(() => null);

      setOpen(false);
      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
    } catch {
      setOpen(false);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert
        open={notice !== null}
        tone={notice?.ok ? "success" : "danger"}
        title={notice?.ok ? "승인했어요" : "승인할 수 없어요"}
        message={notice?.message}
        onClose={() => {
          const ok = notice?.ok;

          setNotice(null);
          if (ok) {
            selection.clear();
            router.refresh();
          }
        }}
      />
      <button type="button" className="btn btn-sm btn-success text-nowrap" disabled={count === 0} onClick={() => setOpen(true)} title={count === 0 ? "승인할 회원을 먼저 골라 주세요" : undefined}>
        <i className="ti ti-user-check me-1" aria-hidden="true" />일괄 승인{count > 0 ? ` (${count}명)` : ""}
      </button>
      {open ? createPortal(
        <>
          <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label="일괄 승인" onClick={() => setOpen(false)}>
            <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">{count}명 일괄 승인</h5>
                  <button type="button" className="btn-close" aria-label="닫기" onClick={() => setOpen(false)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label mb-1" htmlFor="bulk-limit">선호 조건 기본 개수</label>
                    <input id="bulk-limit" type="number" inputMode="numeric" min={PREF_PICK_LIMIT.MIN} max={PREF_PICK_LIMIT.MAX} className="form-control" value={limit} onChange={(e) => setLimit(e.target.value)} />
                    <div className="form-hint mt-1">고른 회원 모두에게 같은 값이 적용돼요. 심사 대기가 아닌 회원은 건너뛰어요.</div>
                  </div>
                  <label className="form-check form-switch m-0">
                    <input type="checkbox" className="form-check-input" checked={event} onChange={(e) => setEvent(e.target.checked)} />
                    <span className="form-check-label fw-bold">오픈 기념 이벤트 적용</span>
                    <small className="form-hint d-block">첫 이용권을 무료로 지급해요. 이미 이용권을 받은 회원에게는 지급하지 않아요.</small>
                  </label>
                  <ApproveGrantFields plans={plans} value={grant} onChange={setGrant} />
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn" onClick={() => setOpen(false)}>닫기</button>
                  <button type="button" className="btn btn-success" disabled={!valid || busy} onClick={approve}>{busy ? "승인 중…" : "승인하기"}</button>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>,
        document.body,
      ) : null}
    </>
  );
}
