"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { IntroductionCandidatePicker } from "@/components/admin/IntroductionCandidatePicker";
import { Section } from "@/components/admin/ui";
import { INTRO_RESPONSE, INTRO_RESPONSE_LABEL, QUOTA_ADJUST, type IntroResponse } from "@/domain/payment";
import { adminFetch } from "@/lib/admin-fetch";
import { formatDateTime } from "@/lib/format-date";
import type { AdminIntroduction, IntroCandidateList } from "@/server/repositories/introduction";
import type { Quota, QuotaAdjustmentRow } from "@/server/repositories/payment";

const RESPONSE_LABEL: Record<IntroResponse, { label: string; color: string }> = {
  [INTRO_RESPONSE.NONE]: { label: INTRO_RESPONSE_LABEL[INTRO_RESPONSE.NONE], color: "bg-yellow-lt" },
  [INTRO_RESPONSE.OK]:   { label: INTRO_RESPONSE_LABEL[INTRO_RESPONSE.OK],   color: "bg-green-lt" },
  [INTRO_RESPONSE.PASS]: { label: INTRO_RESPONSE_LABEL[INTRO_RESPONSE.PASS], color: "bg-secondary-lt" },
};

/**
 * 회원 상세의 소개 관리(승인된 회원). 이용권의 남은 소개 수를 보여 주고, 이성 후보 중에서 골라 소개한다.
 * 소개할 때마다 소개 수가 하나씩 줄고, 남은 수가 0 이면 서버가 막는다.
 */
export function IntroductionManager({
  memberId,
  quota,
  introductions,
  candidateList,
  adjustments,
  year,
  canIntroduce,
}: {
  memberId:      number;
  quota:         Quota;
  introductions: AdminIntroduction[];
  candidateList: IntroCandidateList;
  adjustments:   QuotaAdjustmentRow[];
  year:          number;
  canIntroduce:  boolean;
}) {
  const router                    = useRouter();
  const [busy, setBusy]           = useState(false);
  const [notice, setNotice]       = useState<{ message: string; ok: boolean } | null>(null);
  const [amount, setAmount]       = useState("1");
  const [reason, setReason]       = useState("");
  const [adjusting, setAdjusting] = useState(false); // 소개 수 조정 확인 모달

  /** 소개 수 조정(예: 탈퇴한 회원을 소개해 드린 만큼 +1). */
  async function adjust() {
    setBusy(true);

    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/quota`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ amount: Number(amount), reason }),
      });
      const json = await res.json().catch(() => null);

      setAdjusting(false);
      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        setReason("");
        router.refresh();
      }
    } catch {
      setAdjusting(false);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="소개 관리" icon="heart-handshake">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "처리했어요" : "처리할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />

      <div className="d-flex flex-wrap gap-2 mb-3">
        <span className="badge bg-blue-lt">받을 수 있는 수 {quota.granted}</span>
        <span className="badge bg-secondary-lt">받은 수 {quota.used}</span>
        <span className={"badge " + (quota.remaining > 0 ? "bg-green-lt" : "bg-red-lt")}>남은 수 {quota.remaining}</span>
        {quota.adjusted !== 0 ? <span className="badge bg-purple-lt">운영진 조정 {quota.adjusted > 0 ? `+${quota.adjusted}` : quota.adjusted}</span> : null}
      </div>
      {quota.remaining === 0 ? <p className="text-secondary">남은 소개 수가 없어요. 회원이 이용권을 결제하고 입금을 확인하면 소개할 수 있어요.</p> : null}

      <div className="text-secondary small mb-1">소개한 분</div>
      {introductions.length === 0 ? (
        <div className="text-secondary mb-3">아직 소개한 분이 없어요.</div>
      ) : (
        <div className="table-responsive mb-3">
          <table className="table table-vcenter">
            <tbody>
              {introductions.map((i) => (
                <tr key={i.id}>
                  <td className="fw-bold">{i.name}</td>
                  <td className="text-secondary">{year - i.birthYear}세 · {i.region}</td>
                  <td><span className={`badge ${RESPONSE_LABEL[i.response].color}`}>{RESPONSE_LABEL[i.response].label}</span></td>
                  <td className="text-secondary">{formatDateTime(i.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canIntroduce ? (
        <>
          <AdminConfirm
            open={adjusting}
            title={`소개 수를 ${Number(amount) > 0 ? `${amount} 늘릴까요?` : `${-Number(amount)} 줄일까요?`}`}
            message={reason}
            confirmText={busy ? "처리 중…" : "조정하기"}
            busy={busy}
            onConfirm={adjust}
            onClose={() => setAdjusting(false)}
          />
          <div className="text-secondary small mb-1">소개 수 조정 (예: 탈퇴한 회원을 소개해 드린 만큼 +1)</div>
          <div className="row g-2 align-items-end mb-2">
            <div className="col-4 col-md-2">
              <input type="number" min={-QUOTA_ADJUST.MAX} max={QUOTA_ADJUST.MAX} className="form-control" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="조정할 수" />
            </div>
            <div className="col-8 col-md-7">
              <input className="form-control" maxLength={QUOTA_ADJUST.REASON_MAX} placeholder="조정 이유" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="조정 이유" />
            </div>
            <div className="col-12 col-md-3">
              <button
                type="button"
                className="btn btn-outline-primary w-100"
                disabled={reason.trim() === "" || !Number.isInteger(Number(amount)) || Number(amount) === 0}
                onClick={() => setAdjusting(true)}
              >
                조정하기
              </button>
            </div>
          </div>
          {adjustments.length > 0 ? (
            <div className="table-responsive mb-3">
              <table className="table table-vcenter table-sm">
                <tbody>
                  {adjustments.map((a) => (
                    <tr key={a.id}>
                      <td className={"fw-bold " + (a.amount > 0 ? "text-green" : "text-red")}>{a.amount > 0 ? `+${a.amount}` : a.amount}</td>
                      <td>{a.reason}</td>
                      <td className="text-secondary">{a.adminName}</td>
                      <td className="text-secondary">{formatDateTime(a.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <IntroductionCandidatePicker key={`${candidateList.total}-${candidateList.recommended.map((c) => c.id).join(",")}`} memberId={memberId} {...candidateList} remaining={quota.remaining} year={year} />
        </>
      ) : null}
    </Section>
  );
}
