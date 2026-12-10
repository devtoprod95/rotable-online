"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { A11y, Keyboard } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import { PHOTO_KIND, PHOTO_KIND_LABEL, type PhotoKind } from "@/features/member/domain/member-options";
import { useBodyScrollLock } from "@/shared/lib/use-body-scroll-lock";

/** 크게 볼 사진 한 장. kind 가 있으면 얼굴·스타일 사진인지 표시한다. */
export interface LightboxPhoto {
  id:    number;
  kind?: PhotoKind;
}

const MODULES  = [Keyboard, A11y];
const KEYBOARD = { enabled: true };

/** 사진 종류 배지(카드 위·크게 보기 공통). 얼굴은 진한 분홍, 스타일은 흰 바탕 분홍 글자. */
export function PhotoKindBadge({ kind, className = "" }: { kind: PhotoKind; className?: string }) {
  const tone = kind === PHOTO_KIND.FACE ? "bg-brand-500 text-white" : "bg-white text-brand-700";

  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${tone} ${className}`}>{PHOTO_KIND_LABEL[kind]}</span>;
}

/**
 * 회원 화면의 사진 크게 보기. 관리자 사진 보기(PhotoViewer, PhotoGallery.tsx)와 같은 구성을 회원 화면 디자인으로 만든 것이다.
 * 가운데 어두운 카드(화면을 다 덮지 않음)에 사진을 원본 비율 그대로(잘리지 않게) 보여 주고,
 * 위에 얼굴·스타일 사진 배지와 "몇 / 전체", 아래에 작은 사진 목록을 둔다. 좌우로 밀거나 ‹ › 버튼·키보드 ← → 로 넘긴다.
 * Esc·바깥을 누르면 닫힌다. 여는 쪽은 열 때만 조건부로 넣는다(시작 장 번호를 다시 받게). body 로 포탈해 카드·스와이프 안에서 열어도 화면 기준으로 뜬다.
 */
export function PhotoLightbox({ name, photos, index, onClose }: { name: string; photos: LightboxPhoto[]; index: number; onClose: () => void }) {
  const [current, setCurrent] = useState(index);
  const [swiper, setSwiper]   = useState<SwiperInstance | null>(null);

  useBodyScrollLock(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);

    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  const kind     = photos[current]?.kind;
  const navClass = "absolute top-1/2 z-10 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/30";

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`${name}님 사진 크게 보기`}>
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-zinc-900 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-2 py-3 pr-3 pl-4">
          <div className="flex min-w-0 items-center gap-2">
            {kind ? <PhotoKindBadge kind={kind} /> : <span className="truncate text-sm font-bold">{name}님 사진</span>}
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums">{current + 1} / {photos.length}</span>
          </div>
          <button type="button" aria-label="닫기" onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-xl hover:bg-white/30">×</button>
        </div>

        <div className="relative min-h-0">
          <Swiper modules={MODULES} keyboard={KEYBOARD} initialSlide={index} rewind grabCursor spaceBetween={16} onSwiper={setSwiper} onSlideChange={(s) => setCurrent(s.activeIndex)}>
            {photos.map((photo, i) => (
              // 칸 높이를 고정해(Swiper 기본 height:100% 를 !로 덮어씀) 사진마다 세로 길이가 달라도 늘 같은 칸의 정가운데에 둔다
              <SwiperSlide key={photo.id} className="!flex !h-[min(62dvh,36rem)] items-center justify-center px-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${photo.id}?w=960`} alt={`${name}님 ${photo.kind ? PHOTO_KIND_LABEL[photo.kind] : "사진"} ${i + 1}`} className="max-h-full max-w-full rounded-2xl object-contain" draggable={false} decoding="async" />
              </SwiperSlide>
            ))}
          </Swiper>
          {photos.length > 1 ? (
            <>
              <button type="button" aria-label="이전 사진" onClick={() => swiper?.slidePrev()} className={navClass + " left-2"}>‹</button>
              <button type="button" aria-label="다음 사진" onClick={() => swiper?.slideNext()} className={navClass + " right-2"}>›</button>
            </>
          ) : null}
        </div>

        {photos.length > 1 ? (
          <div className="flex shrink-0 gap-2 overflow-x-auto px-4 pt-3 pb-4">
            {photos.map((photo, i) => (
              <button
                key={photo.id}
                type="button"
                aria-label={`${i + 1}번째 사진`}
                aria-current={i === current}
                onClick={() => swiper?.slideTo(i)}
                className={`relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border-2 first:ml-auto last:mr-auto ${i === current ? "border-white opacity-100" : "border-transparent opacity-50"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${photo.id}?w=96`} alt="" loading="lazy" className="size-full object-cover" draggable={false} />
                {photo.kind === PHOTO_KIND.FACE ? <span className="absolute inset-x-0 bottom-0 bg-brand-500 text-[9px] font-bold leading-4">얼굴</span> : null}
              </button>
            ))}
          </div>
        ) : <div className="h-4 shrink-0" />}
      </div>
    </div>,
    document.body,
  );
}

/** 누르면 크게 보는 사진 한 장(내 정보의 얼굴 사진처럼 작은 동그라미). className 은 감싸는 버튼의 모양. */
export function ZoomablePhoto({ name, photo, className }: { name: string; photo: LightboxPhoto; className: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className={`${className} cursor-zoom-in`} aria-label={`${name}님 사진 크게 보기`} onClick={() => setOpen(true)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/photos/${photo.id}?w=240`} alt="" className="size-full object-cover" />
      </button>
      {open ? <PhotoLightbox name={name} photos={[photo]} index={0} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
