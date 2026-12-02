"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm, AdminDialog } from "@/components/admin/AdminModal";
import { PhotoGallery } from "@/components/admin/PhotoGallery";
import { adminFetch } from "@/lib/admin-fetch";
import type { IntroCandidate, IntroCandidateList } from "@/server/repositories/introduction";

export interface IntroductionCandidateData extends IntroCandidateList {
  remaining: number;
  year:      number;
}

/**
 * 소개 후보 화면. 시스템이 추천한 분이 미리 선택돼 있고, 운영진이 얼굴·프로필을 보고 넣거나 빼서 확정한다.
 * 선택한 분만 소개하고(남은 소개 수 이하), 소개한 분은 다음 목록에서 빠진다.
 */
export function IntroductionCandidatePicker({ memberId, candidates, recommendedIds, remaining, year, dialog }: IntroductionCandidateData & {
  memberId: number;
  dialog?:  { memberName: string; onClose: () => void };
}) {
  const router                   = useRouter();
  const [selected, setSelected]  = useState<Set<number>>(() => new Set(recommendedIds));
  const [confirming, setConfirm] = useState(false);
  const [busy, setBusy]          = useState(false);
  const [notice, setNotice]      = useState<{ message: string; ok: boolean } | null>(null);

  const recommended = new Set(recommendedIds);
  const overQuota   = selected.size > remaining;

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  async function introduce() {
    if (selected.size === 0 || busy) return;

    setBusy(true);
    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/introductions`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ targetIds: [...selected] }),
      });
      const json = await res.json().catch(() => null);

      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        setSelected(new Set());
        router.refresh();
      }
    } catch {
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setConfirm(false);
      setBusy(false);
    }
  }

  const chosen = candidates.filter((c) => selected.has(c.id));
  const others = candidates.filter((c) => !selected.has(c.id));

  function row(candidate: IntroCandidate, picked: boolean) {
    return (
      <tr key={candidate.id}>
        <td style={{ minWidth: "10rem" }}>
          <PhotoGallery label="" photos={candidate.photos} small />
        </td>
        <td>
          <div className="fw-bold">
            {candidate.name}
            {recommended.has(candidate.id) ? <span className="badge bg-blue-lt ms-2">추천</span> : null}
            <span className="badge bg-yellow-lt ms-1">인기 {candidate.okCount}</span>
          </div>
          <div className="text-secondary">{year - candidate.birthYear}세 · {candidate.height}cm · {candidate.region} · {candidate.job}</div>
          {candidate.unmet.length > 0 ? <div className="text-red small">맞지 않는 조건: {candidate.unmet.join(", ")}</div> : null}
          <a href={`/admin/members/${candidate.id}`} target="_blank" rel="noreferrer" className="small">프로필 자세히 보기</a>
        </td>
        <td className="text-end">
          <button type="button" className={`btn btn-sm text-nowrap ${picked ? "btn-outline-danger" : "btn-outline-primary"}`} disabled={busy} onClick={() => toggle(candidate.id)}>
            {picked ? "빼기" : "추가"}
          </button>
        </td>
      </tr>
    );
  }

  const list = (
    <div className="text-start">
      <p className="mb-2">
        남은 소개 {remaining}명 · 추천 {recommendedIds.length}명 · 선택 {selected.size}명
        {overQuota ? <span className="text-red"> (남은 소개 수보다 많아요)</span> : null}
      </p>
      <div className="text-secondary small mb-3">
        회원이 고른 중요 조건을 모두 충족한 분 중 인기(받은 OK 수)가 높은 순으로 추천해요. 사진을 눌러 크게 보고, 빼기·추가로 소개할 분을 정해요. 이미 소개한 분은 나오지 않아요.
      </div>

      <div className="fw-bold mb-1">소개할 분 ({chosen.length}명)</div>
      {chosen.length === 0 ? (
        <p className="text-secondary">고른 분이 없어요. 아래 후보에서 추가해 주세요.</p>
      ) : (
        <div className="table-responsive mb-3">
          <table className="table table-vcenter mb-0"><tbody>{chosen.map((c) => row(c, true))}</tbody></table>
        </div>
      )}

      <div className="fw-bold mb-1">다른 후보 ({others.length}명)</div>
      {others.length === 0 ? (
        <p className="text-secondary mb-0">{candidates.length === 0 ? "소개할 수 있는 분이 없어요." : "더 이상 후보가 없어요."}</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-vcenter mb-0"><tbody>{others.map((c) => row(c, false))}</tbody></table>
        </div>
      )}

      <div className="mt-3">
        <button type="button" className="btn btn-primary" disabled={selected.size === 0 || overQuota || busy} onClick={() => setConfirm(true)}>
          선택한 {selected.size}명 소개하기
        </button>
      </div>
    </div>
  );

  return (
    <>
      {dialog ? (
        !confirming && notice === null ? <AdminDialog title={`${dialog.memberName}님에게 소개하기`} onClose={dialog.onClose}>{list}</AdminDialog> : null
      ) : list}
      <AdminConfirm
        open={confirming}
        title={`${dialog ? `${dialog.memberName}님에게 ` : ""}${selected.size}명을 소개할까요?`}
        message="소개하면 이용권의 남은 소개 수가 소개한 인원만큼 줄어요."
        confirmText={busy ? "처리 중…" : "소개하기"}
        busy={busy}
        onConfirm={introduce}
        onClose={() => { if (!busy) setConfirm(false); }}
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
