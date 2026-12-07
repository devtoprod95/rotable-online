"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { Section } from "@/shared/components/admin/ui";
import { SCORE_ADJUST, SCORE_ITEM_LABEL } from "@/features/introduction/domain/match-score";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import { formatDateTime } from "@/shared/lib/format-date";
import { MemberNameLink } from "@/features/member/components/MemberNameLink";
import type { MemberScore } from "@/features/introduction/server/score-repository";

const DEFAULT_REASON = "인기 회원";

/**
 * 회원 상세의 점수. 합계와 최근 기록을 보여 주고, 운영진이 점수를 올리거나 내린다(기록 1건 추가).
 * 점수가 높을수록 소개 후보에서 먼저 추천된다(조건을 모두 충족한 후보끼리). 회원 화면에는 보이지 않는다.
 */
export function MemberScoreManager({ memberId, score, canEdit }: { memberId: number; score: MemberScore; canEdit: boolean }) {
  const router                = useRouter();
  const [points, setPoints]   = useState("1");
  const [reason, setReason]   = useState(DEFAULT_REASON);
  const [asking, setAsking]   = useState(false);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  async function submit() {
    setBusy(true);
    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/score`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ points: Number(points), reason }),
      });
      const json = await res.json().catch(() => null);

      setAsking(false);
      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        setReason(DEFAULT_REASON);
        router.refresh();
      }
    } catch {
      setAsking(false);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  const n = Number(points);

  return (
    <Section title="점수" icon="star">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "처리했어요" : "처리할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <AdminConfirm
        open={asking}
        title={`점수를 ${n > 0 ? `${n}점 올릴까요?` : `${-n}점 내릴까요?`}`}
        message={reason}
        confirmText={busy ? "처리 중…" : "적용하기"}
        busy={busy}
        onConfirm={submit}
        onClose={() => setAsking(false)}
      />

      <div className="d-flex align-items-baseline gap-2 mb-3">
        <span className="text-secondary small">현재 점수</span>
        <span className="fs-2 fw-bold">{score.total}</span>
      </div>

      {canEdit ? (
        <>
          <div className="text-secondary small mb-1">점수 조정 (예: 인기 많은 회원 +10)</div>
          <div className="row g-2 align-items-end mb-3">
            <div className="col-4 col-md-2">
              <input type="number" min={-SCORE_ADJUST.MAX} max={SCORE_ADJUST.MAX} className="form-control" value={points} onChange={(e) => setPoints(e.target.value)} aria-label="조정할 점수" />
            </div>
            <div className="col-8 col-md-7">
              <input className="form-control" maxLength={SCORE_ADJUST.REASON_MAX} placeholder="이유" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="점수 조정 이유" />
            </div>
            <div className="col-12 col-md-3">
              <button type="button" className="btn btn-outline-primary w-100" disabled={reason.trim() === "" || !Number.isInteger(n) || n === 0} onClick={() => setAsking(true)}>
                점수 조정하기
              </button>
            </div>
          </div>
        </>
      ) : null}

      {score.entries.length === 0 ? (
        <div className="text-secondary">점수 기록이 없어요.</div>
      ) : (
        <div className="table-responsive">
          <table className="table table-vcenter table-sm mb-0">
            <tbody>
              {score.entries.map((e) => (
                <tr key={e.id}>
                  <td className={"fw-bold " + (e.points > 0 ? "text-green" : "text-red")}>{e.points > 0 ? `+${e.points}` : e.points}</td>
                  <td><span className="badge bg-secondary-lt">{SCORE_ITEM_LABEL[e.item]}</span></td>
                  <td>{e.from ? <><MemberNameLink id={e.from.id} name={e.from.name} />님이 매칭 희망</> : e.reason}</td>
                  <td className="text-secondary">{e.adminName}</td>
                  <td className="text-secondary">{formatDateTime(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}
