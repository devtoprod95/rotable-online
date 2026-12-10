"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { A11y, Keyboard, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import { PHOTO_KIND_LABEL, type PhotoKind } from "@/features/member/domain/member-options";

/** kind 가 있으면 크게 볼 때 얼굴·스타일 사진인지 사진마다 표시한다. */
export interface GalleryPhoto {
  id:    number;
  kind?: PhotoKind;
}

/**
 * 사진 크게 보기 모달(Swiper). index 가 null 이면 닫혀 있다.
 * 터치로 밀거나 마우스로 끌어 넘기고, 좌우 버튼·키보드 ← → 도 된다. 아래 점으로 몇 번째 사진인지 보여 주고, 제목에 얼굴·스타일 사진을 표시한다.
 * Escape 나 바깥을 누르면 닫는다. 모달 틀은 Tabler 클래스, 슬라이드는 Swiper(색은 admin.css 의 --adm-* 변수)를 쓴다.
 */
export function PhotoViewer({ label, photos, index, setIndex }: {
  label:    string;
  photos:   GalleryPhoto[];
  index:    number | null;
  setIndex: (index: number | null) => void;
}) {
  const open                = index !== null;
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    // 다른 모달(소개하기) 위에 뜰 수 있으므로 Escape 는 먼저 받아 이 창만 닫고, 아래 모달까지 전달하지 않는다.
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIndex(null);
      }
    };
    const hadOpen = document.body.classList.contains("modal-open");
    window.addEventListener("keydown", onKeyDown, true);
    document.body.classList.add("modal-open"); // 모달이 열려 있는 동안 뒤 화면은 스크롤되지 않게 한다

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (!hadOpen) {
        document.body.classList.remove("modal-open");
      }
    };
  }, [open, setIndex]);

  if (index === null) {
    return null;
  }

  const kind  = photos[index]?.kind;
  const title = kind ? PHOTO_KIND_LABEL[kind] : label;

  // body 로 띄워 다른 모달 안에서 열어도 잘리거나 가려지지 않게 하고, adm-viewer-layer 로 다른 모달보다 위에 둔다.
  return createPortal(
    <div className="adm-viewer-layer" onClick={(e) => e.stopPropagation()}>
      <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={() => setIndex(null)}>
        <div className="modal-dialog modal-lg modal-dialog-centered" role="document" onClick={(e) => e.stopPropagation()}>
          <div className="modal-content adm-viewer">
            <div className="adm-viewer-head">
              <div className="d-flex align-items-center gap-2 min-w-0">
                {kind ? <span className={`adm-viewer-kind ${kind === "face" ? "is-face" : "is-style"}`}>{title}</span> : <span className="adm-viewer-title">{title}</span>}
                <span className="adm-viewer-count">{index + 1} / {photos.length}</span>
              </div>
              <button type="button" className="adm-viewer-close" aria-label="닫기" onClick={() => setIndex(null)}>
                <i className="ti ti-x" />
              </button>
            </div>
            <div className="modal-body p-0 position-relative">
              <Swiper
                modules={[Keyboard, A11y]}
                initialSlide={index}
                onSwiper={setSwiper}
                keyboard={{ enabled: true }}
                rewind
                grabCursor
                spaceBetween={16}
                onSlideChange={(s) => setIndex(s.activeIndex)}
                className="adm-viewer-swiper"
              >
                {photos.map((photo, i) => (
                  <SwiperSlide key={photo.id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photos/${photo.id}?w=960`} alt={`${photo.kind ? PHOTO_KIND_LABEL[photo.kind] : label} ${i + 1}`} className="adm-viewer-img" draggable={false} />
                  </SwiperSlide>
                ))}
              </Swiper>
              {photos.length > 1 ? (
                <>
                  {/* 좌우 버튼은 Swiper 기본 화살표(전용 글꼴) 대신 Tabler 아이콘으로 그린다 */}
                  <button type="button" className="adm-viewer-nav adm-viewer-prev" aria-label="이전 사진" onClick={() => swiper?.slidePrev()}>
                    <i className="ti ti-chevron-left" />
                  </button>
                  <button type="button" className="adm-viewer-nav adm-viewer-next" aria-label="다음 사진" onClick={() => swiper?.slideNext()}>
                    <i className="ti ti-chevron-right" />
                  </button>
                </>
              ) : null}
            </div>
            {photos.length > 1 ? (
              <div className="adm-viewer-thumbs">
                {photos.map((photo, i) => (
                  <button key={photo.id} type="button" className={`adm-viewer-thumb${i === index ? " active" : ""}`} aria-label={`${i + 1}번째 사진`} aria-current={i === index} onClick={() => swiper?.slideTo(i)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/photos/${photo.id}?w=96`} alt="" loading="lazy" draggable={false} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" />
    </div>,
    document.body,
  );
}

/**
 * 회원 사진 줄. 사진을 누르면 PhotoViewer 로 크게 보인다.
 * 상세 화면 사진은 옆으로 밀어 넘기는 줄(Swiper)이라 모바일에서도 한 줄로 크게 보인다. 마우스로도 끌어 넘길 수 있다.
 * small 이면 목록용 작은 사진(줄바꿈 배치)이고, 사진이 없을 때 글 대신 기본 이미지를 보여 준다.
 */
export function PhotoGallery({ label, photos, small = false }: { label: string; photos: GalleryPhoto[]; small?: boolean }) {
  const [index, setIndex] = useState<number | null>(null);

  return (
    <div>
      {label ? <div className="text-secondary small mb-1">{label}</div> : null}
      {photos.length === 0 ? (
        small ? (
          <span className="adm-photo adm-photo-sm adm-photo-empty" role="img" aria-label="사진 없음"><i className="ti ti-user" /></span>
        ) : <div className="text-secondary">사진이 없어요.</div>
      ) : null}
      {small ? (
        <div className="d-flex flex-wrap gap-2">
          {photos.map((photo, i) => (
            <button key={photo.id} type="button" className="adm-photo-btn" onClick={() => setIndex(i)} aria-label={`${label} ${i + 1} 크게 보기`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${photo.id}?w=240`} alt={`${label} ${i + 1}`} className="adm-photo adm-photo-sm" />
            </button>
          ))}
        </div>
      ) : photos.length > 0 ? (
        <div className="adm-photo-strip">
          <Swiper modules={[A11y]} slidesPerView="auto" spaceBetween={8} grabCursor a11y={{ prevSlideMessage: "이전 사진", nextSlideMessage: "다음 사진" }}>
            {photos.map((photo, i) => (
              <SwiperSlide key={photo.id}>
                <button type="button" className="adm-photo-btn" onClick={() => setIndex(i)} aria-label={`${label} ${i + 1} 크게 보기`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photos/${photo.id}?w=480`} alt={`${label} ${i + 1}`} className="adm-photo" draggable={false} />
                </button>
              </SwiperSlide>
            ))}
          </Swiper>
        </div>
      ) : null}

      <PhotoViewer label={label} photos={photos} index={index} setIndex={setIndex} />
    </div>
  );
}

/**
 * 회원 상세의 프로필 사진(얼굴 → 스타일 순). 한 번에 한 장만 크게 보이고 옆으로 밀어 넘긴다.
 * 사진마다 얼굴·스타일 표시와 몇 번째인지 겹쳐 보이고, 누르면 PhotoViewer 로 크게 본다. 점은 사진 아래 따로 둔다.
 */
export function ProfilePhotoCarousel({ label, photos }: { label: string; photos: GalleryPhoto[] }) {
  const [index, setIndex] = useState<number | null>(null);

  if (photos.length === 0) {
    return (
      <div className="adm-profile-photos">
        <div className="adm-profile-photo adm-profile-photo-empty" role="img" aria-label={`${label} 없음`}>
          <i className="ti ti-photo-off" aria-hidden="true" />
          <span>사진이 없어요</span>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-profile-photos">
      <Swiper modules={[Pagination, A11y]} pagination={{ clickable: true }} spaceBetween={12} grabCursor a11y={{ prevSlideMessage: "이전 사진", nextSlideMessage: "다음 사진" }}>
        {photos.map((photo, i) => (
          <SwiperSlide key={photo.id}>
            <button type="button" className="adm-profile-photo" onClick={() => setIndex(i)} aria-label={`${label} ${i + 1} 크게 보기`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${photo.id}?w=960`} alt={`${label} ${i + 1}`} draggable={false} />
              {photo.kind ? <span className={`adm-viewer-kind ${photo.kind === "face" ? "is-face" : "is-style"}`}>{PHOTO_KIND_LABEL[photo.kind]}</span> : null}
              <span className="adm-viewer-count">{i + 1} / {photos.length}</span>
            </button>
          </SwiperSlide>
        ))}
      </Swiper>

      <PhotoViewer label={label} photos={photos} index={index} setIndex={setIndex} />
    </div>
  );
}
