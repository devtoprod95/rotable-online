"use client";

import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { ProfilePhotoCarousel } from "@/features/member/components/PhotoGallery";
import { AdminPhoneCopy } from "@/features/member/components/AdminPhoneCopy";
import { GenderBadge } from "@/features/member/components/GenderBadge";
import { MemberStatusBadge } from "@/features/member/components/MemberStatusBadge";
import { MEMBER_STATUS, type Gender, type MemberStatus } from "@/features/member/domain/member-options";
import type { MemberSummary } from "@/features/member/domain/member-summary";

/** 이 글자 수를 넘는 값은 한 줄 전체를 쓴다. */
const WIDE_LENGTH = 8;

/**
 * 회원 목록의 "상세 보기": 목록을 떠나지 않고 모달에서 회원의 사진·프로필·소개글·선호 조건·이용 현황을 읽기 전용으로 본다.
 * 열 때 한 번 불러온다(GET /api/admin/members/:id/summary). 고치기·지급은 회원 상세(수정)에서 한다.
 * name 을 주면 [상세 보기] 버튼 대신 그 이름을 누르는 글자 버튼으로 보여 준다(이름을 눌러 모달로 보는 목록).
 * 모달(AdminDialog)은 document.body 에 그려진다. React 이벤트는 이 컴포넌트를 거쳐 올라가므로 행(ClickableRow) 이동은 여기서 막는다.
 */
export function MemberQuickView({ memberId, name }: { memberId: number; name?: string }) {
  const [open, setOpen]       = useState(false);
  const [data, setData]       = useState<MemberSummary | null>(null);
  const [error, setError]     = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const stop = (event: MouseEvent | KeyboardEvent) => event.stopPropagation();

  async function show(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    setOpen(true);
    setData(null);
    setError(null);
    setLoading(true);

    try {
      const res = await adminRequest(`/api/admin/members/${memberId}/summary`);

      if (res.ok && res.data) {
        setData(res.data as MemberSummary);
      } else {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <span onClick={stop} onKeyDown={stop}>
      {name === undefined ? (
        <button type="button" className="btn btn-outline-primary btn-sm text-nowrap" onClick={show}>
          <i className="ti ti-id me-1" aria-hidden="true" />상세 보기
        </button>
      ) : (
        <button type="button" className="adm-name-link adm-name-btn text-break" title="누르면 회원 정보를 모달로 봐요" onClick={show}>
          {name}
        </button>
      )}
      {open ? (
        <AdminDialog title="회원 정보" onClose={() => setOpen(false)}>
          <div className="text-start text-reset">
            {loading ? <div className="text-secondary text-center py-4">불러오는 중…</div> : null}
            {error !== null ? <div className="alert alert-danger mb-0">{error}</div> : null}
            {data !== null ? <Summary data={data} /> : null}
          </div>
        </AdminDialog>
      ) : null}
    </span>
  );
}

function Summary({ data }: { data: MemberSummary }) {
  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <div className="fw-bold mb-1 text-center">프로필 사진 <span className="text-secondary fw-normal small">얼굴 → 스타일 · {data.photos.length}장</span></div>
        <div className="adm-quick-photo text-center"><ProfilePhotoCarousel label="프로필 사진" photos={data.photos} /></div>
      </div>

      {/* 사진 바로 아래에 회원 정보와 프로필 항목을 한 카드로 이어서 위아래로 오가지 않게 한다.
          모바일은 회원 ID·이름, 상태·자동 정지 면제, 휴대폰 순으로 세 줄에 나눠 보여 준다. */}
      <div className="card card-sm">
        <div className={`card-status-start ${data.gender === "M" ? "bg-blue" : "bg-pink"}`} />
        <div className="card-body d-flex flex-column gap-3 p-3">
          <div className="row g-2">
            <div className="col-4 col-lg-2">
              <div className="text-secondary small mb-1">회원 ID</div>
              <div className="adm-quick-value fs-3 fw-bold lh-sm">{data.id}</div>
            </div>
            <div className="col-8 col-lg-3">
              <div className="text-secondary small mb-1">이름</div>
              <div className="adm-quick-value flex-wrap gap-1">
                <span className="fs-3 fw-bold text-break lh-sm">{data.name}</span>
                <GenderBadge gender={data.gender as Gender} />
              </div>
            </div>
            <div className="col-4 col-lg-2">
              <div className="text-secondary small mb-1">상태</div>
              <div className="adm-quick-value"><MemberStatusBadge status={data.status as MemberStatus} /></div>
            </div>
            <div className="col-8 col-lg-2">
              <div className="text-secondary small mb-1">자동 정지 면제</div>
              <div className="adm-quick-value">
                <span className={data.autoSuspendExempt ? "badge bg-blue-lt" : "badge bg-secondary-lt"}>
                  {data.autoSuspendExempt ? "적용 중" : "미적용"}
                </span>
              </div>
            </div>
            <div className="col-12 col-lg-3">
              <div className="text-secondary small mb-1">휴대폰 (누르면 복사)</div>
              <div className="adm-quick-value"><AdminPhoneCopy phone={data.phone} large /></div>
            </div>
          </div>
          {data.status === MEMBER_STATUS.SUSPENDED ? (
            <div className="alert alert-danger mb-0 py-2 d-flex flex-column gap-2">
              <div><span className="fw-bold small me-2">정지 일시</span>{data.suspendedAt ?? "기록 없음"}</div>
              {data.suspendReason !== "" ? (
                <div>
                  <div className="fw-bold small">정지 사유</div>
                  <div className="text-break" style={{ whiteSpace: "pre-wrap" }}>{data.suspendReason}</div>
                </div>
              ) : null}
            </div>
          ) : null}
          {data.usage !== null ? (
            <div className="d-flex flex-wrap justify-content-center gap-1 pt-3 border-top">
              <span className="badge bg-blue-lt"><i className="ti ti-ticket me-1" aria-hidden="true" />{data.usage.planName ?? "소개권 없음"}</span>
              <span className="badge bg-green-lt">소개 {data.usage.remaining}</span>
              <span className="badge bg-purple-lt"><i className="ti ti-hearts me-1" aria-hidden="true" />매칭권 {data.usage.tickets}</span>
            </div>
          ) : null}
          {/* row 의 음수 위 여백이 pt 를 지우므로, 선과 여백은 바깥 div 에 둔다 */}
          <div className="pt-3 border-top">
            <div className="row g-2">
              {data.facts.map((f) => (
                <div key={f.label} className={f.value.length > WIDE_LENGTH ? "col-12" : "col-6"}>
                  <div className="text-secondary small">
                    {f.label}
                    {f.public === undefined ? null : <span className={`badge ms-1 ${f.public ? "bg-green-lt" : "bg-secondary-lt"}`}>{f.public ? "상대에게 공개" : "비공개"}</span>}
                  </div>
                  <div className="fw-bold text-break">{f.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {data.hobbies.length > 0 ? (
        <Block title="취미" icon="mood-happy">
          <div className="d-flex flex-wrap gap-1">
            {data.hobbies.map((h) => <span key={h} className="badge bg-pink-lt">{h}</span>)}
          </div>
        </Block>
      ) : null}

      {data.texts.length > 0 ? (
        <Block title="자기소개" icon="message-circle">
          <div className="d-flex flex-column">
            {data.texts.map((t, i) => (
              <div key={t.label} className={i > 0 ? "pt-3 mt-3 border-top" : ""}>
                <div className="text-secondary small fw-bold mb-1">{t.label}</div>
                <div className="text-break lh-lg" style={{ whiteSpace: "pre-wrap" }}>{t.text}</div>
              </div>
            ))}
          </div>
        </Block>
      ) : null}

      {data.prefs.length > 0 ? (
        <Block title="선호 조건" icon="heart-search">
          {data.picksNone ? (
            <div className="alert alert-warning mb-2 py-2 small">중요 선호 조건을 고르지 않고 저장했어요.</div>
          ) : null}
          <div className="d-flex flex-column">
            {data.prefs.map((p, i) => (
              <div key={p.label} className={"d-flex align-items-center gap-2 py-2" + (i > 0 ? " border-top" : "")}>
                <span className="text-secondary small fw-bold flex-shrink-0 adm-quick-pref-label">{p.label}</span>
                <span className="fw-bold text-break">{p.value}</span>
                {p.picked ? <span className="badge bg-orange-lt ms-auto flex-shrink-0">중요</span> : null}
              </div>
            ))}
          </div>
        </Block>
      ) : null}
    </div>
  );
}

/** 영역 하나(취미·자기소개·선호 조건). 위의 회원 정보 카드와 같은 카드 모양에 제목 줄을 달아 영역끼리 구분한다. */
function Block({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <div className="card card-sm">
      <div className="card-header py-2">
        <h4 className="card-title mb-0"><i className={`ti ti-${icon} me-1 text-secondary`} aria-hidden="true" />{title}</h4>
      </div>
      <div className="card-body p-3">{children}</div>
    </div>
  );
}
