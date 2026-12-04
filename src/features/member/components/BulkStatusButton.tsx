"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { ApproveGrantFields, approveGrantPayload, approveGrantValid, EMPTY_APPROVE_GRANT, type ApproveGrant } from "@/features/payment/components/ApproveGrantFields";
import type { GrantPlan } from "@/features/payment/components/GrantForm";
import { useSelectedIds } from "@/features/payment/components/GrantSelection";
import { BULK_STATUS_FROM, MEMBER_STATUS, MEMBER_STATUS_LABEL, PREF_PICK_LIMIT, STATUS_NEEDS_REASON, type MemberStatus } from "@/features/member/domain/member-options";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

const TARGETS = Object.keys(BULK_STATUS_FROM) as MemberStatus[];

/**
 * 회원 목록의 [상태 변경]. 고른 회원의 상태를 한 번에 바꾼다(현재 상태가 맞지 않는 회원은 서버가 건너뛴다. 규칙은 BULK_STATUS_FROM).
 * 승인 완료로 바꾸면 심사 대기는 승인(선호 조건 기본 개수 설정)이고 이용권·매칭권을 함께 지급할 수 있다. 승인 거절·정지는 사유를 적는다(회원도 본다).
 * 고른 회원이 없으면 비활성이다.
 */
export function BulkStatusButton({ plans }: { plans: GrantPlan[] }) {
  const router              = useRouter();
  const selection           = useSelectedIds();
  const [open, setOpen]     = useState(false);
  const [target, setTarget] = useState<MemberStatus>(MEMBER_STATUS.ACTIVE);
  const [limit, setLimit]   = useState(String(PREF_PICK_LIMIT.DEFAULT));
  const [reason, setReason] = useState("");
  const [grant, setGrant]   = useState<ApproveGrant>(EMPTY_APPROVE_GRANT);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  if (selection === null) {
    return null;
  }

  const count       = selection.ids.length;
  const needsReason = STATUS_NEEDS_REASON.includes(target);
  const active      = target === MEMBER_STATUS.ACTIVE;
  const valid       = (!needsReason || reason.trim() !== "")
    && (!active || (Number.isInteger(Number(limit)) && Number(limit) >= PREF_PICK_LIMIT.MIN && Number(limit) <= PREF_PICK_LIMIT.MAX && approveGrantValid(grant)));

  async function change() {
    if (selection === null) {
      return;
    }

    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/members/status", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          memberIds: selection.ids,
          status:    target,
          ...(active ? { limit: Number(limit), grant: approveGrantPayload(grant) ?? undefined } : {}),
          ...(needsReason ? { reason: reason.trim() } : {}),
        }),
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
        title={notice?.ok ? "변경했어요" : "변경할 수 없어요"}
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
      <button type="button" className="btn btn-sm btn-success text-nowrap" disabled={count === 0} onClick={() => setOpen(true)} title={count === 0 ? "상태를 바꿀 회원을 먼저 골라 주세요" : undefined}>
        <i className="ti ti-user-check me-1" aria-hidden="true" />상태 변경{count > 0 ? ` (${count}명)` : ""}
      </button>
      {open ? createPortal(
        <>
          <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label="회원 상태 일괄 변경" onClick={() => setOpen(false)}>
            <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">{count}명 상태 변경</h5>
                  <button type="button" className="btn-close" aria-label="닫기" onClick={() => setOpen(false)} />
                </div>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label mb-1" htmlFor="bulk-status">바꿀 상태</label>
                    <select id="bulk-status" className="form-select" value={target} onChange={(e) => setTarget(e.target.value as MemberStatus)}>
                      {TARGETS.map((s) => <option key={s} value={s}>{MEMBER_STATUS_LABEL[s]}</option>)}
                    </select>
                    <div className="form-hint mt-1">
                      {(BULK_STATUS_FROM[target] ?? []).map((s) => MEMBER_STATUS_LABEL[s]).join(" · ")} 회원만 바뀌고, 그 밖의 회원은 건너뛰어요.
                    </div>
                  </div>
                  {active ? (
                    <>
                      <div>
                        <label className="form-label mb-1" htmlFor="bulk-limit">선호 조건 기본 개수</label>
                        <input id="bulk-limit" type="number" inputMode="numeric" min={PREF_PICK_LIMIT.MIN} max={PREF_PICK_LIMIT.MAX} className="form-control" value={limit} onChange={(e) => setLimit(e.target.value)} />
                        <div className="form-hint mt-1">심사 대기 회원을 승인할 때 정해요. 이미 정해진 회원(거절·정지 복구)은 그대로예요.</div>
                      </div>
                      <ApproveGrantFields plans={plans} value={grant} onChange={setGrant} />
                    </>
                  ) : null}
                  {needsReason ? (
                    <div>
                      <label className="form-label mb-1" htmlFor="bulk-reason">사유 (회원도 볼 수 있어요)</label>
                      <textarea id="bulk-reason" className="form-control" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
                    </div>
                  ) : null}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn" onClick={() => setOpen(false)}>닫기</button>
                  <button type="button" className="btn btn-success" disabled={!valid || busy} onClick={change}>{busy ? "변경 중…" : "변경하기"}</button>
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
