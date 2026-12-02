"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { MemberPhotoPreview } from "@/components/admin/MemberPhotoPreview";
import { adminFetch } from "@/lib/admin-fetch";
import type { IntroCandidate, IntroCandidateList } from "@/server/repositories/introduction";

export interface IntroductionCandidateData extends IntroCandidateList {
  remaining: number;
  year:      number;
}

type Tab = "chosen" | "others";

/**
 * 소개 후보 화면(회원 목록의 "소개하기" 모달, 회원 상세의 소개 관리에서 같이 쓴다).
 * - 위: 받는 회원이 고른 중요 조건, 남은 소개 수. 그 아래 탭 [소개할 분 | 다른 후보].
 * - 시스템이 추천한 분이 "소개할 분"에 미리 들어가 있고, 운영진이 카드의 빼기·추가로 정한다. 남은 소개 수보다 많이 고를 수 없다.
 * - 카드에는 얼굴 사진 1장만 불러오고, 누르면 얼굴·스타일 사진을 모두 넘겨 본다.
 * - 아래: "선택한 N명 소개하기"(전체 너비). 소개한 분은 다음 목록에서 빠진다.
 */
export function IntroductionCandidatePicker({ memberId, seekerPicks, candidates, recommendedIds, remaining, year, dialog }: IntroductionCandidateData & {
  memberId: number;
  dialog?:  { memberName: string; onClose: () => void };
}) {
  const router                   = useRouter();
  const [selected, setSelected]  = useState<Set<number>>(() => new Set(recommendedIds));
  const [tab, setTab]            = useState<Tab>(recommendedIds.length > 0 ? "chosen" : "others");
  const [onlyMatched, setOnly]   = useState(true); // 다른 후보: 중요 조건을 모두 충족한 분만
  const [confirming, setConfirm] = useState(false);
  const [busy, setBusy]          = useState(false);
  const [notice, setNotice]      = useState<{ message: string; ok: boolean } | null>(null);

  const recommended = new Set(recommendedIds);
  const full        = selected.size >= remaining;
  const chosen      = candidates.filter((c) => selected.has(c.id));
  const others      = candidates.filter((c) => !selected.has(c.id));
  const shownOthers = onlyMatched ? others.filter((c) => c.unmet.length === 0) : others;
  const showDialog  = dialog !== undefined && !confirming && notice === null;

  // 모달이 떠 있는 동안 Escape 로 닫고, 뒤 화면은 스크롤되지 않게 한다.
  useEffect(() => {
    if (!showDialog) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && dialog.onClose();
    document.addEventListener("keydown", onKeyDown);
    document.body.classList.add("modal-open");

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("modal-open");
    };
  }, [showDialog, dialog]);

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < remaining) {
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

  function card(c: IntroCandidate) {
    const picked = selected.has(c.id);

    return (
      <div key={c.id} className="col-6 col-md-4 col-lg-3">
        <div className={`card h-100 adm-cand${picked ? " adm-cand-picked" : ""}`}>
          <div className="position-relative">
            <MemberPhotoPreview name={c.name} photos={c.photos} variant="cover" />
            <div className="adm-cand-badges">
              {recommended.has(c.id) ? <span className="badge bg-blue text-white">추천</span> : null}
              <span className="badge bg-dark text-white"><i className="ti ti-heart me-1" />{c.okCount}</span>
            </div>
          </div>
          <div className="card-body p-2">
            <div className="fw-bold text-truncate">{c.name} <span className="text-secondary fw-normal">{year - c.birthYear}세</span></div>
            <div className="text-secondary small text-truncate">{c.height}cm · {c.region} · {c.job}</div>
            {c.unmet.length > 0 ? <div className="text-red small">안 맞음: {c.unmet.join(", ")}</div> : null}
            <a href={`/admin/members/${c.id}`} target="_blank" rel="noreferrer" className="small">프로필 보기</a>
          </div>
          <div className="card-footer p-2">
            <button
              type="button"
              className={`btn btn-sm w-100 ${picked ? "btn-outline-danger" : "btn-primary"}`}
              disabled={busy || (!picked && full)}
              onClick={() => toggle(c.id)}
            >
              <i className={`ti ${picked ? "ti-minus" : "ti-plus"} me-1`} />
              {picked ? "빼기" : full ? "남은 소개 수 다 찼어요" : "추가"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const summary = (
    <div className="d-flex flex-column gap-2">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <span className="text-secondary small">{dialog ? `${dialog.memberName}님이` : "회원이"} 고른 중요 조건</span>
        {seekerPicks.length === 0 ? (
          <span className="text-secondary small">아직 고르지 않았어요(고르기 전에는 추천하지 않아요)</span>
        ) : seekerPicks.map((item) => (
          <span key={item.key} className="adm-chip">
            <i className="ti ti-check" />
            {item.label}: {item.value}
          </span>
        ))}
      </div>
      <ul className="nav nav-tabs adm-cand-tabs" role="tablist">
        <li className="nav-item" role="presentation">
          <button type="button" role="tab" aria-selected={tab === "chosen"} className={`nav-link${tab === "chosen" ? " active" : ""}`} onClick={() => setTab("chosen")}>
            소개할 분 <span className="badge bg-primary text-white ms-1">{chosen.length}</span>
          </button>
        </li>
        <li className="nav-item" role="presentation">
          <button type="button" role="tab" aria-selected={tab === "others"} className={`nav-link${tab === "others" ? " active" : ""}`} onClick={() => setTab("others")}>
            다른 후보 <span className="badge bg-secondary-lt ms-1">{others.length}</span>
          </button>
        </li>
      </ul>
    </div>
  );

  const grid = tab === "chosen" ? (
    chosen.length === 0 ? (
      <div className="text-center text-secondary py-5">
        <p className="mb-2">{recommendedIds.length === 0 && candidates.length > 0 ? "조건에 맞는 추천 후보가 없어요." : "소개할 분을 아직 고르지 않았어요."}</p>
        {others.length > 0 ? <button type="button" className="btn btn-outline-primary" onClick={() => setTab("others")}>다른 후보에서 고르기</button> : null}
      </div>
    ) : <div className="row g-3">{chosen.map(card)}</div>
  ) : (
    <>
      <label className="form-check form-switch mb-3">
        <input type="checkbox" className="form-check-input" checked={onlyMatched} onChange={(e) => setOnly(e.target.checked)} />
        <span className="form-check-label">중요 조건을 모두 충족한 분만 보기</span>
      </label>
      {shownOthers.length === 0 ? (
        <div className="text-center text-secondary py-5">
          {candidates.length === 0 ? "소개할 수 있는 분이 없어요." : onlyMatched ? "조건을 모두 충족한 다른 후보가 없어요. 위 스위치를 끄면 모든 후보를 볼 수 있어요." : "다른 후보가 없어요."}
        </div>
      ) : <div className="row g-3">{shownOthers.map(card)}</div>}
    </>
  );

  const action = (
    <div className="w-100">
      <div className="d-flex justify-content-between small text-secondary mb-2">
        <span>선택 {selected.size}명 / 남은 소개 {remaining}명</span>
        <span>추천 {recommendedIds.length}명</span>
      </div>
      <button type="button" className="btn btn-primary w-100" disabled={selected.size === 0 || selected.size > remaining || busy} onClick={() => setConfirm(true)}>
        선택한 {selected.size}명 소개하기
      </button>
    </div>
  );

  return (
    <>
      {dialog === undefined ? (
        <div className="text-start d-flex flex-column gap-3">
          {summary}
          {grid}
          {action}
        </div>
      ) : showDialog ? (
        <>
          <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${dialog.memberName}님에게 소개하기`} onClick={dialog.onClose}>
            <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable modal-fullscreen-md-down" role="document" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content text-start">
                <div className="modal-header">
                  <h5 className="modal-title">{dialog.memberName}님에게 소개하기</h5>
                  <button type="button" className="btn-close" aria-label="닫기" onClick={dialog.onClose} />
                </div>
                <div className="px-3 pt-3 border-bottom">{summary}</div>
                <div className="modal-body adm-cand-body">{grid}</div>
                <div className="modal-footer">{action}</div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>
      ) : null}
      <AdminConfirm
        open={confirming}
        title={`${dialog ? `${dialog.memberName}님에게 ` : ""}${selected.size}명을 소개할까요?`}
        message={<>{chosen.map((c) => c.name).join(", ")}<br />소개하면 이용권의 남은 소개 수가 소개한 인원만큼 줄어요.</>}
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
