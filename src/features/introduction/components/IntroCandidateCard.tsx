"use client";

import { useState } from "react";
import { A11y, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import { EDUCATION_OPTIONS, PHOTO_KIND_LABEL, PROFILE_TEXT_FIELDS, koreanAge } from "@/features/member/domain/member-options";
import type { IntroCandidate } from "@/features/introduction/server/repository";

/**
 * 소개 후보 카드 한 장. 사진은 카드 안에서 좌우로 넘기고(모달 없음), "프로필 보기"는 카드 아래로 간략 프로필을 펼친다.
 * 사진은 지금 보는 장과 다음 장까지만 불러온다. 선택 여부·버튼 동작은 부모(IntroductionCandidatePicker)가 정한다.
 */
export function IntroCandidateCard({ c, year, picked, recommended, disabled, addLabel, onToggle }: {
  c:           IntroCandidate;
  year:        number;
  picked:      boolean;
  recommended: boolean;
  disabled:    boolean;
  addLabel:    string;
  onToggle:    () => void;
}) {
  const [swiper, setSwiper]   = useState<SwiperInstance | null>(null);
  const [reached, setReached] = useState(0); // 지금까지 본 가장 뒤쪽 사진 번호
  const [open, setOpen]       = useState(false);

  const education = EDUCATION_OPTIONS.find((o) => o.level === c.education)?.label ?? "";
  const facts     = [
    ["학력",    education],
    ["종교",    c.religion],
    ["MBTI",    c.mbti],
    ["흡연",    c.isSmoker ? "흡연" : "비흡연"],
    ["음주",    c.drink],
    ["사는 곳", `${c.region} ${c.regionDetail}`.trim()],
  ] as const;

  return (
    <div className={`card adm-cand${picked ? " adm-cand-picked" : ""}`}>
      <div className="position-relative">
        {c.photos.length === 0 ? (
          <span className="adm-cand-photo adm-photo-empty" role="img" aria-label={`${c.name}님 사진 없음`}><i className="ti ti-user" /></span>
        ) : (
          <>
            <Swiper
              modules={[Pagination, A11y]}
              onSwiper={setSwiper}
              onSlideChange={(s) => setReached((prev) => Math.max(prev, s.activeIndex))}
              pagination={{ clickable: true }}
              grabCursor
              className="adm-cand-swiper"
            >
              {c.photos.map((photo, i) => (
                <SwiperSlide key={photo.id}>
                  {i <= reached + 1 ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/photos/${photo.id}?w=480`} alt={`${c.name}님 ${PHOTO_KIND_LABEL[photo.kind]} ${i + 1}`} className="adm-cand-photo" draggable={false} decoding="async" />
                  ) : null}
                </SwiperSlide>
              ))}
            </Swiper>
            {c.photos.length > 1 ? (
              <>
                <button type="button" className="adm-cand-nav adm-cand-prev" aria-label="이전 사진" onClick={() => swiper?.slidePrev()}><i className="ti ti-chevron-left" /></button>
                <button type="button" className="adm-cand-nav adm-cand-next" aria-label="다음 사진" onClick={() => swiper?.slideNext()}><i className="ti ti-chevron-right" /></button>
              </>
            ) : null}
          </>
        )}
        <div className="adm-cand-badges">
          {recommended ? <span className="badge bg-blue text-white">추천</span> : null}
          <span className="badge bg-dark text-white" title="점수 합계(운영진 조정 + 매칭 희망 받을 때마다 1점)"><i className="ti ti-star me-1" />점수 {c.score}</span>
          {c.recentlyActive ? <span className="badge bg-green text-white" title="추천 설정의 최근 접속 기간 안에 접속한 분">최근 접속</span> : null}
          <span className="badge bg-dark text-white" title="이 분이 다른 회원에게 소개되어 매칭 희망을 받은 횟수"><i className="ti ti-heart me-1" />매칭 희망 {c.okCount}</span>
        </div>
      </div>

      <div className="card-body p-2">
        <div className="fw-bold text-truncate">{c.name} <span className="text-secondary fw-normal">{koreanAge(year, c.birthYear)}세</span></div>
        <div className="text-secondary small text-truncate">{c.height}cm · {c.region} · {c.job}</div>
        <div className="small fw-bold"><i className="ti ti-star text-orange me-1" />점수 {c.score} <span className="text-secondary fw-normal" title="이 분이 다른 회원에게 소개되어 매칭 희망을 받은 횟수">· 매칭 희망 {c.okCount}</span></div>
        {c.unmet.length > 0 ? <div className="text-red small">안 맞음: {c.unmet.join(", ")}</div> : null}
        {c.reverseUnmet.length > 0
          ? <div className="text-orange small" title="이 분이 고른 중요 조건 중 소개받을 회원이 맞추지 못한 것">이 분이 꼭 원한 조건과 다름: {c.reverseUnmet.join(", ")}</div>
          : <div className="text-green small" title="이 분이 고른 중요 조건도 소개받을 회원이 모두 맞춰요">이 분이 꼭 원한 조건에도 맞음</div>}
        <button type="button" className="btn btn-link btn-sm p-0 mt-1" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          프로필 {open ? "접기" : "보기"} <i className={`ti ${open ? "ti-chevron-up" : "ti-chevron-down"}`} />
        </button>

        {open ? (
          <div className="adm-cand-detail mt-2">
            <dl className="adm-cand-facts">
              {facts.map(([label, value]) => value === "" ? null : (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {c.hobbies.length > 0 ? (
              <div className="d-flex flex-wrap gap-1 mb-2">
                {c.hobbies.map((h) => <span key={h} className="adm-chip adm-chip-off">{h}</span>)}
              </div>
            ) : null}
            {PROFILE_TEXT_FIELDS.filter((f) => c[f.key] !== "").map((f) => (
              <p key={f.key} className="adm-cand-intro mb-1"><b>{f.short}</b> · {c[f.key]}</p>
            ))}
          </div>
        ) : null}
      </div>

      <div className="card-footer p-2">
        <button type="button" className={`btn btn-sm w-100 ${picked ? "btn-outline-danger" : "btn-primary"}`} disabled={disabled} onClick={onToggle}>
          <i className={`ti ${picked ? "ti-minus" : "ti-plus"} me-1`} />
          {picked ? "빼기" : addLabel}
        </button>
      </div>
    </div>
  );
}
