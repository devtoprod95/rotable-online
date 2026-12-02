"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm, AdminDialog } from "@/components/admin/AdminModal";
import { adminFetch } from "@/lib/admin-fetch";
import type { IntroCandidate } from "@/server/repositories/introduction";

export interface IntroductionCandidateData {
  candidates: IntroCandidate[];
  remaining:  number;
  year:       number;
}

export function IntroductionCandidatePicker({ memberId, candidates, remaining, year, dialog }: IntroductionCandidateData & {
  memberId: number;
  dialog?:  { memberName: string; onClose: () => void };
}) {
  const router              = useRouter();
  const [target, setTarget] = useState<IntroCandidate | null>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  async function introduce() {
    if (target === null || busy) return;

    setBusy(true);
    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/introductions`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ targetId: target.id }),
      });
      const json = await res.json().catch(() => null);

      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } catch {
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setTarget(null);
      setBusy(false);
    }
  }

  const list = (
    <div className="text-start">
      {dialog ? <p className="mb-2">남은 소개 {remaining}명</p> : null}
      <div className="text-secondary small mb-1">소개할 수 있는 이성 회원 (승인 완료, 아직 소개하지 않은 분)</div>
      {candidates.length === 0 ? (
        <p className="text-secondary mb-0">소개할 수 있는 분이 없어요.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-vcenter mb-0">
            <tbody>
              {candidates.map((candidate) => (
                <tr key={candidate.id}>
                  <td>
                    <div className="fw-bold">{candidate.name}</div>
                    <div className="text-secondary">{year - candidate.birthYear}세 · {candidate.height}cm · {candidate.region} · {candidate.job}</div>
                  </td>
                  <td className="text-end">
                    <button type="button" className="btn btn-sm btn-primary text-nowrap" disabled={remaining === 0 || busy} onClick={() => setTarget(candidate)}>
                      소개하기
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <>
      {dialog ? (
        target === null && notice === null ? <AdminDialog title={`${dialog.memberName}님에게 소개하기`} onClose={dialog.onClose}>{list}</AdminDialog> : null
      ) : list}
      <AdminConfirm
        open={target !== null}
        title={`${dialog ? `${dialog.memberName}님에게 ` : ""}${target?.name ?? ""}님을 소개할까요?`}
        message="소개하면 이용권의 남은 소개 수가 1 줄어요."
        confirmText={busy ? "처리 중…" : "소개하기"}
        busy={busy}
        onConfirm={introduce}
        onClose={() => { if (!busy) setTarget(null); }}
      />
      <AdminAlert
        open={notice !== null}
        tone={notice?.ok ? "success" : "danger"}
        title={notice?.ok ? "소개했어요" : "소개하지 못했어요"}
        message={notice?.ok ? undefined : notice?.message}
        onClose={() => {
          setNotice(null);
          dialog?.onClose();
        }}
      />
    </>
  );
}
