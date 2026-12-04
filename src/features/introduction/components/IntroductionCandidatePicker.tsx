"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { IntroCandidateCard } from "@/features/introduction/components/IntroCandidateCard";
import { MAX_INTRODUCE } from "@/features/introduction/domain/introduction-rules";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import type { ApiBody } from "@/shared/lib/api-response";
import type { IntroCandidate, IntroCandidateList } from "@/features/introduction/server/repository";

export interface IntroductionCandidateData extends IntroCandidateList {
  remaining: number; // 지금 쓰는 이용권의 남은 소개 수(한 번에 소개할 수 있는 최대)
  later:     number; // 다음 이용권들의 소개 수(지금 이용권을 다 쓴 뒤에 소개한다)
  year:      number;
}

type Tab = "chosen" | "others";

/**
 * 소개 후보 화면(회원 목록의 "소개하기" 모달, 회원 상세의 소개 관리에서 같이 쓴다).
 * - 위: 받는 회원이 고른 중요 조건, 남은 소개 수. 그 아래 탭 [소개할 분 | 다른 후보].
 * - 시스템이 추천한 분(최대 5명)이 "소개할 분"에 미리 들어가 있고, 운영진이 카드의 빼기·추가로 정한다. 남은 소개 수와 5명 중 작은 수까지만 고를 수 있다.
 * - "다른 후보"는 쪽(15명)별로 서버에서 불러온다. 카드(IntroCandidateCard)에서 사진을 넘겨 보고 프로필을 펼친다.
 * - 아래: "선택한 N명 소개하기"(전체 너비). 소개한 분은 다음 목록에서 빠진다.
 */
export function IntroductionCandidatePicker({ memberId, seekerPicks, recommended: recommendedList, candidates: firstPage, total: firstTotal, page: firstPageNo, pageSize, remaining, later, year, dialog }: IntroductionCandidateData & {
  memberId: number;
  dialog?:  { memberName: string; onClose: () => void };
}) {
  const router                    = useRouter();
  const [selected, setSelected]   = useState<Map<number, IntroCandidate>>(() => new Map(recommendedList.map((c) => [c.id, c])));
  const [tab, setTab]             = useState<Tab>(recommendedList.length > 0 ? "chosen" : "others");
  const [onlyMatched, setOnly]    = useState(true); // 다른 후보: 중요 조건을 모두 충족한 분만
  const [query, setQuery]         = useState("");   // 다른 후보: 이름·휴대폰 번호로 직접 찾기(입력 중인 값)
  const [searched, setSearched]   = useState("");   // 지금 목록에 적용된 검색어
  const [list, setList]           = useState({ candidates: firstPage, total: firstTotal, page: firstPageNo });
  const [loading, setLoading]     = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirming, setConfirm]  = useState(false);
  const [busy, setBusy]           = useState(false);
  const [notice, setNotice]       = useState<{ message: string; ok: boolean } | null>(null);

  const recommended = new Set(recommendedList.map((c) => c.id));
  const maxPick     = Math.min(remaining, MAX_INTRODUCE);
  const full        = selected.size >= maxPick;
  const chosen      = [...selected.values()];
  const pageCount   = Math.max(1, Math.ceil(list.total / pageSize));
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

  function toggle(c: IntroCandidate) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(c.id)) {
        next.delete(c.id);
      } else if (next.size < maxPick) {
        next.set(c.id, c);
      }

      return next;
    });
  }

  // 다른 후보의 쪽·필터를 바꾸면 서버에서 그 쪽만 다시 불러온다.
  async function load(page: number, matched: boolean, q: string = searched) {
    setLoading(true);
    setLoadError(null);
    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/introductions?page=${page}&matched=${matched ? 1 : 0}&q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const json = await res.json().catch(() => null) as ApiBody<IntroCandidateList> | null;

      if (res.ok && json?.data) {
        setList({ candidates: json.data.candidates, total: json.data.total, page: json.data.page });
        setOnly(matched);
        setSearched(q);
      } else {
        setLoadError(json?.message ?? "후보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    } catch {
      setLoadError("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  async function introduce() {
    if (selected.size === 0 || busy) return;

    setBusy(true);
    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/introductions`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ targetIds: [...selected.keys()] }),
      });
      const json = await res.json().catch(() => null);

      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        setSelected(new Map());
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
      <div key={c.id} className="col">
        <IntroCandidateCard
          c={c}
          year={year}
          picked={picked}
          recommended={recommended.has(c.id)}
          disabled={busy || (!picked && full)}
          addLabel={full ? (remaining < MAX_INTRODUCE ? "남은 소개 수 다 찼어요" : `최대 ${MAX_INTRODUCE}명까지예요`) : "추가"}
          onToggle={() => toggle(c)}
        />
      </div>
    );
  }

  const summary = (
    <div className="d-flex flex-column gap-2">
      {/* 소개할 분을 고르는 기준이라 맨 위에 눈에 띄게 둔다(회원 상세에서는 따로 보여 주지 않는다). */}
      <div className="card card-sm border-primary bg-primary-lt">
        <div className="card-body py-2">
          <div className="fw-bold mb-2">
            <i className="ti ti-list-check me-1" aria-hidden="true" />
            {dialog ? `${dialog.memberName}님이` : "회원이"} 고른 중요 선호 조건
          </div>
          {seekerPicks.length === 0 ? (
            <div className="text-secondary">아직 고르지 않았어요. 고르기 전에는 추천하지 않아요.</div>
          ) : (
            <div className="d-flex flex-wrap gap-2">
              {seekerPicks.map((item) => (
                <span key={item.key} className="badge bg-white text-body border fs-5 fw-semibold px-2 py-1">
                  <i className="ti ti-check text-primary me-1" aria-hidden="true" />
                  {item.label}: {item.value}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="text-secondary small">
        <i className="ti ti-star text-orange me-1" /><b>점수</b>: 운영진이 준 점수 합계(추천 1순위)
        <span className="mx-2">·</span>
        <i className="ti ti-heart me-1" /><b>매칭 희망</b>: 이 분이 다른 회원에게 소개되어 매칭 희망을 받은 횟수(점수가 같을 때 순서)
      </div>
      <ul className="nav nav-tabs adm-cand-tabs" role="tablist">
        <li className="nav-item" role="presentation">
          <button type="button" role="tab" aria-selected={tab === "chosen"} className={`nav-link${tab === "chosen" ? " active" : ""}`} onClick={() => setTab("chosen")}>
            소개할 분 <span className="badge bg-primary text-white ms-1">{chosen.length}</span>
          </button>
        </li>
        <li className="nav-item" role="presentation">
          <button type="button" role="tab" aria-selected={tab === "others"} className={`nav-link${tab === "others" ? " active" : ""}`} onClick={() => setTab("others")}>
            다른 후보 <span className="badge bg-secondary-lt ms-1">{list.total}</span>
          </button>
        </li>
      </ul>
    </div>
  );

  const grid = tab === "chosen" ? (
    chosen.length === 0 ? (
      <div className="text-center text-secondary py-5">
        <p className="mb-2">{recommendedList.length === 0 && list.total > 0 ? "조건에 맞는 추천 후보가 없어요." : "소개할 분을 아직 고르지 않았어요."}</p>
        {list.total > 0 ? <button type="button" className="btn btn-outline-primary" onClick={() => setTab("others")}>다른 후보에서 고르기</button> : null}
      </div>
    ) : <div className="row row-cols-2 row-cols-md-3 row-cols-lg-4 row-cols-xl-5 g-3 align-items-start">{chosen.map(card)}</div>
  ) : (
    <>
      <form className="d-flex gap-2 mb-2" onSubmit={(e) => { e.preventDefault(); void load(1, onlyMatched, query.trim()); }}>
        <input className="form-control" placeholder="이름 또는 휴대폰 번호로 직접 찾기" value={query} maxLength={30} onChange={(e) => setQuery(e.target.value)} aria-label="후보 검색" />
        <button type="submit" className="btn btn-primary text-nowrap" disabled={loading}><i className="ti ti-search me-1" aria-hidden="true" />검색</button>
        {searched !== "" ? <button type="button" className="btn btn-outline-secondary text-nowrap" disabled={loading} onClick={() => { setQuery(""); void load(1, onlyMatched, ""); }}>초기화</button> : null}
      </form>
      {searched !== "" ? (
        <div className="text-secondary small mb-3">‘{searched}’ 검색 결과예요. 검색할 때는 중요 조건 충족과 관계없이 모두 보여 줘요(카드에 못 맞춘 조건이 표시돼요).</div>
      ) : (
        <label className="form-check form-switch mb-3">
          <input type="checkbox" className="form-check-input" checked={onlyMatched} disabled={loading} onChange={(e) => load(1, e.target.checked)} />
          <span className="form-check-label">중요 조건을 모두 충족한 분만 보기</span>
        </label>
      )}
      {loadError ? <div className="text-red small mb-2">{loadError}</div> : null}
      {list.candidates.length === 0 && !loading ? (
        <div className="text-center text-secondary py-5">
          {searched !== "" ? "검색한 분 중 소개할 수 있는 분이 없어요. 이미 소개했거나, 승인 완료가 아니거나, 같은 성별일 수 있어요." : onlyMatched ? "조건을 모두 충족한 후보가 없어요. 위 스위치를 끄면 모든 후보를 볼 수 있어요." : "소개할 수 있는 분이 없어요."}
        </div>
      ) : <div className={`row row-cols-2 row-cols-md-3 row-cols-lg-4 row-cols-xl-5 g-3 align-items-start${loading ? " opacity-50" : ""}`} aria-busy={loading}>{list.candidates.map(card)}</div>}
      {pageCount > 1 ? (
        <div className="d-flex justify-content-center align-items-center gap-3 mt-3">
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={loading || list.page <= 1} onClick={() => load(list.page - 1, onlyMatched)}>
            <i className="ti ti-chevron-left" /> 이전
          </button>
          <span className="small text-secondary">{list.page} / {pageCount}쪽 · 총 {list.total}명</span>
          <button type="button" className="btn btn-sm btn-outline-secondary" disabled={loading || list.page >= pageCount} onClick={() => load(list.page + 1, onlyMatched)}>
            다음 <i className="ti ti-chevron-right" />
          </button>
        </div>
      ) : null}
    </>
  );

  const action = (
    <div className="w-100">
      {later > 0 ? (
        <div className="alert alert-info py-2 px-3 mb-2 d-flex align-items-start gap-2" role="note">
          <i className="ti ti-info-circle mt-1" aria-hidden="true" />
          <div>
            지금 이용권으로 <b>{remaining}명</b>까지 소개할 수 있어요. 다음 이용권({later}명)은 이 이용권을 다 쓴 뒤에 소개해요.
          </div>
        </div>
      ) : null}
      <div className="d-flex justify-content-between small text-secondary mb-2">
        <span>선택 {selected.size}명 / 최대 {maxPick}명</span>
        <span>추천 {recommendedList.length}명</span>
      </div>
      <button type="button" className="btn btn-primary w-100" disabled={selected.size === 0 || selected.size > maxPick || busy} onClick={() => setConfirm(true)}>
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
