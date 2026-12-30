"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { ApproveGrantFields, approveGrantPayload, approveGrantValid, EMPTY_APPROVE_GRANT, type ApproveGrant } from "@/features/payment/components/ApproveGrantFields";
import type { GrantPlan } from "@/features/payment/components/GrantForm";
import { useSelectedIds } from "@/features/payment/components/GrantSelection";
import { BULK_STATUS_FROM, MEMBER_STATUS, MEMBER_STATUS_LABEL, STATUS_NEEDS_REASON, bulkStatusRule, type MemberStatus } from "@/features/member/domain/member-options";
import { adminRequest } from "@/features/admin/lib/admin-fetch";

const TARGETS = Object.keys(BULK_STATUS_FROM) as MemberStatus[];

/**
 * 회원 목록의 [상태 변경]. 고른 회원의 상태를 한 번에 바꾼다(현재 상태가 맞지 않는 회원은 서버가 건너뛴다. 규칙은 BULK_STATUS_FROM).
 * 승인 완료로 바꾸면 심사 대기는 승인(선호 조건은 기본 1개)이고 소개권·매칭권을 함께 지급할 수 있다. 승인 거절·정지는 사유를 적는다(회원도 본다).
 * 고른 회원이 없으면 비활성이다.
 */
export function BulkStatusButton({ plans, members }: { plans: GrantPlan[]; members: { id: number; status: MemberStatus }[] }) {
  const router              = useRouter();
  const selection           = useSelectedIds();
  const [open, setOpen]     = useState(false);
  const [target, setTarget] = useState<MemberStatus>(MEMBER_STATUS.ACTIVE);
  const [reason, setReason] = useState("");
  const [grant, setGrant]   = useState<ApproveGrant>(EMPTY_APPROVE_GRANT);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  if (selection === null) {
    return null;
  }

  const count       = selection.ids.length;
  const selected    = members.filter((m) => selection.ids.includes(m.id));
  const outside     = count - selected.length;
  const eligible    = selected.filter((m) => BULK_STATUS_FROM[target]?.includes(m.status)).length;
  const blocked     = eligible === 0 && outside === 0;
  const needsReason = STATUS_NEEDS_REASON.includes(target);
  const active      = target === MEMBER_STATUS.ACTIVE;
  const valid       = !blocked && (!needsReason || reason.trim() !== "")
    && (!active || approveGrantValid(grant));

  const summary = Object.values(MEMBER_STATUS).flatMap((status) => {
    const total = selected.filter((m) => m.status === status).length;

    return total ? [`${MEMBER_STATUS_LABEL[status]} ${total}명`] : [];
  });
  if (outside > 0) {
    summary.push(`현재 목록 밖 ${outside}명`);
  }

  async function change() {
    if (selection === null) {
      return;
    }

    setBusy(true);

    try {
      const res = await adminRequest("/api/admin/members/status", {
        method:  "POST",
        json:    {
          memberIds: selection.ids,
          status:    target,
          ...(active ? { grant: approveGrantPayload(grant) ?? undefined } : {}),
          ...(needsReason ? { reason: reason.trim() } : {}),
        },
      });

      setOpen(false);
      setNotice({ message: res.message, ok: res.ok });
      if (res.status === 409) {
        router.refresh();
      }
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
      <button type="button" className="btn btn-sm btn-success text-nowrap" disabled={count === 0} onClick={() => { setGrant((prev) => ({ ...prev, method: EMPTY_APPROVE_GRANT.method })); setOpen(true); }} title={count === 0 ? "상태를 바꿀 회원을 먼저 골라 주세요" : undefined}>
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
                    <div className="form-hint mt-2">현재 상태 · {summary.join(" · ")}</div>
                    <div className={blocked ? "text-danger mt-2" : "mt-2"} aria-live="polite">
                      <div className="fw-bold">
                        {outside > 0
                          ? "목록 밖의 회원은 변경할 때 상태를 확인해요."
                          : blocked && selected.every((m) => m.status === target)
                            ? `선택한 회원은 이미 ‘${MEMBER_STATUS_LABEL[target]}’ 상태예요.`
                            : `변경 가능 ${eligible}명 · 제외 ${count - eligible}명`}
                      </div>
                      <div>{bulkStatusRule(target)}</div>
                    </div>
                  </div>
                  {active && !blocked ? (
                    <ApproveGrantFields plans={plans} value={grant} onChange={setGrant} />
                  ) : null}
                  {needsReason && !blocked ? (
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
