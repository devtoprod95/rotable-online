"use client";

import { useCallback, useState } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { IntroHistoryLegend } from "@/features/introduction/components/IntroHistoryLegend";
import { IntroHistoryTable } from "@/features/introduction/components/IntroHistoryTable";
import { MemberPhotoPreview } from "@/features/member/components/MemberPhotoPreview";
import type { GalleryPhoto } from "@/features/member/components/PhotoGallery";
import { GenderBadge } from "@/features/member/components/GenderBadge";
import { MemberStatusBadge } from "@/features/member/components/MemberStatusBadge";
import { MEMBER_HISTORY_SORTS, MEMBER_HISTORY_TABS, type MemberHistorySort, type MemberHistoryTab } from "@/features/introduction/domain/member-history";
import type { Gender, MemberStatus } from "@/features/member/domain/member-options";
import type { IntroHistoryRow, MemberIntroSummary } from "@/features/introduction/server/repository";

interface HistoryData {
  member:  { name: string; status: MemberStatus; gender: Gender; birthYear: number; region: string };
  summary: MemberIntroSummary;
  photos:  Record<number, GalleryPhoto[]>; // 회원 id → 얼굴·스타일 사진(썸네일)
  items:   IntroHistoryRow[];
  total:   number;
  page:    number;
  size:    number;
}

/** API 응답. 날짜는 JSON 이라 글자로 온다(받은 뒤 Date 로 바꾼다). */
type WireRow     = Omit<IntroHistoryRow, "createdAt" | "respondedAt" | "reverseRespondedAt"> & { createdAt: string; respondedAt: string | null; reverseRespondedAt: string | null };
type WireHistory = Omit<HistoryData, "items"> & { items: WireRow[] };

const toDate = (v: string | null): Date | null => (v === null ? null : new Date(v));

const STATS: { key: keyof MemberIntroSummary; label: string; icon: string; hint?: string }[] = [
  { key: "received",   label: "받은 소개",      icon: "inbox" },
  { key: "ok",         label: "OK",             icon: "heart",           hint: "이 회원이 OK 한 소개" },
  { key: "pass",       label: "패스",           icon: "x",               hint: "이 회원이 패스한 소개" },
  { key: "waiting",    label: "답 대기",        icon: "clock",           hint: "아직 답하지 않은 소개" },
  { key: "matched",    label: "매칭 성사",      icon: "heart-handshake", hint: "서로 매칭 희망한 수" },
  { key: "introduced", label: "소개된 횟수",    icon: "send",            hint: "다른 회원에게 소개된 수" },
  { key: "gotOk",      label: "받은 매칭 희망", icon: "thumb-up",        hint: "소개된 회원 중 매칭 희망을 받은 수" },
];

/**
 * 회원별 소개·매칭 이력(모달). 회원 목록과 회원 상세가 같이 쓴다(이력 화면은 이 모달 하나).
 * 열 때와 탭·정렬·쪽을 바꿀 때마다 GET /api/admin/members/:id/history 로 불러온다.
 * 폭 1200px 미만은 전체 화면 창(화면 폭 규칙이 창 폭과 같게), 통계는 2칸씩. 이력은 768px 이상 좁은 표(IntroHistoryTable 의 photos), 그보다 좁으면 카드 목록.
 * 버튼은 목록 행(ClickableRow) 안에도 있으므로 누름이 행 이동으로 번지지 않게 막는다.
 */
export function MemberHistoryButton({ memberId, className = "btn btn-outline-secondary btn-sm text-nowrap" }: { memberId: number; className?: string }) {
  const [open, setOpen]       = useState(false);
  const [tab, setTab]         = useState<MemberHistoryTab>("received");
  const [sort, setSort]       = useState<MemberHistorySort>("newest");
  const [data, setData]       = useState<HistoryData | null>(null);
  const [error, setError]     = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (next: { tab: MemberHistoryTab; sort: MemberHistorySort; page: number }) => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ tab: next.tab, sort: next.sort, page: String(next.page) });
      const res   = await adminRequest<WireHistory>(`/api/admin/members/${memberId}/history?${query}`);
      if (!res.ok || res.data === null) {
        setError(res.message);

        return;
      }
      const d = res.data;
      setData({
        ...d,
        items: d.items.map((r) => ({ ...r, createdAt: new Date(r.createdAt), respondedAt: toDate(r.respondedAt), reverseRespondedAt: toDate(r.reverseRespondedAt) })),
      });
    } finally {
      setLoading(false);
    }
  }, [memberId]);

  /** 탭·정렬·쪽을 바꾸고 그 조건으로 다시 불러온다. 열 때는 처음 조건(받은 소개·최신순·1쪽)으로. */
  function go(next: { tab: MemberHistoryTab; sort: MemberHistorySort; page: number }) {
    setTab(next.tab);
    setSort(next.sort);
    void load(next);
  }

  function show() {
    setData(null);
    setOpen(true);
    go({ tab: "received", sort: "newest", page: 1 });
  }

  const pages  = data === null ? 1 : Math.max(1, Math.ceil(data.total / data.size));
  const offset = data === null ? 0 : (data.page - 1) * data.size;
  const rowNo  = (index: number): number => (data === null ? index + 1 : sort === "newest" ? data.total - offset - index : offset + index + 1);

  return (
    <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className={className} onClick={show}>
        <i className="ti ti-history me-1" aria-hidden="true" />소개·매칭 이력
      </button>
      {open ? (
        <AdminDialog xl title="소개·매칭 이력" onClose={() => setOpen(false)}>
          <div className="text-start text-reset d-flex flex-column gap-3 mt-2">
            {error !== null ? <div className="alert alert-danger mb-0">{error}</div> : null}
            {data === null ? (
              loading ? <div className="text-secondary text-center py-4">불러오는 중…</div> : null
            ) : (
              <>
                {/* 회원: 왼쪽 사진, 오른쪽에 이름·성별 / 상태 / 출생·지역을 한 줄씩 */}
                <div className="card card-sm">
                  <div className="card-body d-flex align-items-center gap-3">
                    <MemberPhotoPreview name={data.member.name} photos={data.photos[memberId] ?? []} variant="thumb" />
                    <div className="d-flex flex-column gap-1 min-w-0">
                      <div className="d-flex align-items-center gap-2"><span className="fs-3 fw-bold text-break">{data.member.name}</span><GenderBadge gender={data.member.gender} /></div>
                      <div><MemberStatusBadge status={data.member.status} /></div>
                      <div className="text-secondary">{data.member.birthYear}년생 · {data.member.region}</div>
                    </div>
                  </div>
                </div>

                <div className="row g-2">
                  {STATS.map((s) => (
                    <div key={s.key} className="col-6 col-md-3 col-xl">
                      <div className="card card-sm">
                        <div className="card-body py-2">
                          <div className="text-secondary small"><i className={`ti ti-${s.icon} me-1`} aria-hidden="true" />{s.label}</div>
                          <div className="fs-2 fw-bold" title={s.hint}>{data.summary[s.key]}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="card">
                  {/* PC: 탭 오른쪽에 정렬. 모바일: 탭(3개를 같은 폭으로) 아래에 정렬 한 줄 */}
                  <div className="card-header adm-list-head">
                    <ul className="nav nav-tabs card-header-tabs adm-history-tabs">
                      {MEMBER_HISTORY_TABS.map((t) => (
                        <li key={t.value} className="nav-item">
                          <button type="button" className={`nav-link${tab === t.value ? " active" : ""}`} onClick={() => go({ tab: t.value, sort, page: 1 })}>
                            <i className={`ti ti-${t.icon} me-1`} aria-hidden="true" />{t.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="adm-history-tools">
                      <IntroHistoryLegend className="btn btn-sm btn-outline-secondary text-nowrap" />
                      <select className="form-select form-select-sm" value={sort} aria-label="정렬" onChange={(e) => go({ tab, sort: e.target.value as MemberHistorySort, page: 1 })}>
                        {MEMBER_HISTORY_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </div>
                  </div>
                  <div style={{ opacity: loading ? 0.5 : 1 }} aria-busy={loading}>
                    {data.items.length === 0 ? (
                      <div className="card-body text-center text-secondary py-4">이력이 없어요</div>
                    ) : (
                      <IntroHistoryTable items={data.items} photos={data.photos} hide={tab === "introduced" ? "target" : "member"} rowNo={rowNo} />
                    )}
                  </div>
                  {pages > 1 ? (
                    <div className="card-footer d-flex align-items-center justify-content-between gap-2">
                      <button type="button" className="btn btn-outline-secondary" disabled={loading || data.page <= 1} onClick={() => go({ tab, sort, page: data.page - 1 })}>‹ 이전</button>
                      <span className="text-secondary small">{data.page} / {pages}쪽 · 총 {data.total}건</span>
                      <button type="button" className="btn btn-outline-secondary" disabled={loading || data.page >= pages} onClick={() => go({ tab, sort, page: data.page + 1 })}>다음 ›</button>
                    </div>
                  ) : (
                    <div className="card-footer text-secondary small">총 {data.total}건</div>
                  )}
                </div>
              </>
            )}
          </div>
        </AdminDialog>
      ) : null}
    </span>
  );
}
