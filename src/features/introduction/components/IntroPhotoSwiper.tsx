"use client";

import { useState, type CSSProperties, type ReactEventHandler, type ReactNode } from "react";
import { A11y, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";
import { PhotoKindBadge, PhotoLightbox, type LightboxPhoto } from "@/features/member/components/PhotoLightbox";

// Swiper 옵션은 렌더마다 새로 만들지 않는다(바뀐 것으로 보고 다시 설정하면 넘기는 중에 끊긴다).
/** 사진 영역을 가리키는 클래스. 바깥 소개 목록의 noSwipingSelector 가 같은 값을 쓴다. */
export const PHOTO_ZONE_CLASS = "intro-photo-zone";

/** 사진 칸 크기. 모든 카드·화면 폭에서 같은 비율(4:5)이고, 너무 커지지 않게 최대 높이를 둔다. 사진은 잘리지 않게 전체를 보여 주고, 남는 곳은 같은 사진을 흐리게 깔아 채운다. */
const PHOTO_BOX = "aspect-[4/5] max-h-[26rem] w-full";

/** 사진 요청이 한 번 실패하면(no-store 라 브라우저가 다시 시도하지 않는다) 주소를 바꿔 최대 RETRY_MAX 번 다시 받는다. */
const RETRY_MAX = 2;

const retryPhoto: ReactEventHandler<HTMLImageElement> = (event) => {
  const img   = event.currentTarget;
  const tries = Number(img.dataset.tries ?? "0");

  if (tries >= RETRY_MAX) {
    return;
  }

  img.dataset.tries = String(tries + 1);
  const base        = img.src.replace(/&retry=\d+$/, "");
  window.setTimeout(() => { img.src = `${base}&retry=${tries + 1}`; }, 500 * (tries + 1));
};

const MODULES    = [Pagination, A11y];
const PAGINATION = { clickable: true };
const DOTS       = {
  "--swiper-pagination-color":                   "white",
  "--swiper-pagination-bullet-inactive-color":   "white",
  "--swiper-pagination-bullet-inactive-opacity": "0.6",
  "--swiper-pagination-bullet-size":             "6px",
  "--swiper-pagination-bottom":                  "0.5rem",
} as CSSProperties;

/**
 * 소개받은 분의 사진을 좌우로 넘겨 보는 영역(Swiper). 터치로 밀거나 마우스로 끌어 넘기고, 마우스를 올리면 좌우 버튼도 나온다.
 * 사진 칸은 모든 카드에서 같은 크기(PHOTO_BOX: 4:5 비율, 최대 높이)이고, 사진은 비율대로 전체가 보인다(object-contain). 남는 곳은 같은 사진을 흐리게 깔아 빈칸처럼 보이지 않게 한다. 지금 사진 번호와 점(pagination)을 보여 준다.
 * 넘기는 목록 안의 다른 카드(아직 안 보이는 칸)에서 크기를 잘못 재지 않도록 observer·observeParents 로 칸 크기가 바뀌면 다시 잰다.
 * children 은 사진 위에 겹쳐 보여 줄 내용(이름·나이)이다.
 * 소개 카드 목록(IntroductionCarousel) 안에서도 쓴다. 두 스와이프가 섞이지 않게,
 * 바깥 목록이 이 영역(PHOTO_ZONE_CLASS)의 터치를 무시한다(noSwipingSelector).
 * 주의: swiper-no-swiping 클래스를 이 안쪽 Swiper 의 조상에 달면 안쪽 Swiper 도 터치를 무시해서 모바일에서 사진이 안 넘어간다.
 * 즉 사진 위에서 밀면 사진만 넘어가고(끝 사진에서도 다음 분으로 넘어가지 않는다), 다음 분은 사진 아래나 위쪽 이전·다음 버튼으로 넘긴다.
 * 사진은 지금 장과 다음 장까지만 불러온다. 사진을 누르면 PhotoLightbox 로 잘리지 않은 원본 비율로 크게 본다(넘기려고 민 것은 Swiper 가 누름으로 보지 않는다).
 */
export function IntroPhotoSwiper({ name, photos, children }: { name: string; photos: LightboxPhoto[]; children?: ReactNode }) {
  const [swiper, setSwiper]   = useState<SwiperInstance | null>(null);
  const [index, setIndex]     = useState(0);
  const [reached, setReached] = useState(0);
  const [zoom, setZoom]       = useState<number | null>(null); // 크게 보는 사진 번호. null = 닫힘

  if (photos.length === 0) {
    return (
      <div className={`relative flex ${PHOTO_BOX} items-center justify-center overflow-hidden rounded-2xl bg-brand-50 text-5xl`} role="img" aria-label={`${name}님 사진 없음`}>
        <span aria-hidden="true">💌</span>
        {children}
      </div>
    );
  }

  const closeZoom = () => setZoom(null);
  const navClass  = "absolute top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-lg text-white group-hover:flex";

  return (
    <div className={`${PHOTO_ZONE_CLASS} group relative ${PHOTO_BOX} overflow-hidden rounded-2xl bg-brand-50`}>
      <Swiper
        modules={MODULES}
        grabCursor
        pagination={PAGINATION}
        onSwiper={setSwiper}
        onSlideChange={(s) => {
          setIndex(s.activeIndex);
          setReached((prev) => Math.max(prev, s.activeIndex));
        }}
        style={DOTS}
        observer
        observeParents
        className="!absolute inset-0 h-full w-full"
      >
        {photos.map(({ id }, i) => (
          <SwiperSlide key={id} className="relative !h-full cursor-zoom-in" onClick={() => setZoom(i)}>
            {i <= reached + 1 ? (
              <>
                {/* 뒤: 같은 사진을 칸에 꽉 채워 흐리게(가로 사진·긴 세로 사진의 남는 곳을 채운다). 같은 주소라 한 번만 받는다 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${id}?w=96`} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" draggable={false} decoding="async" onError={retryPhoto} />
                {/* 앞: 사진 전체를 비율대로 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/photos/${id}?w=960`} alt={`${name}님 사진 ${i + 1}`} className="absolute inset-0 h-full w-full object-contain" draggable={false} decoding="async" onError={retryPhoto} />
              </>
            ) : null}
          </SwiperSlide>
        ))}
      </Swiper>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 via-black/20 to-transparent px-4 pb-6 pt-12 text-white">{children}</div>
      {/* 지금 사진이 얼굴인지 스타일인지 + 누르면 크게 볼 수 있다는 표시 */}
      <span className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5">
        {photos[index]?.kind ? <PhotoKindBadge kind={photos[index].kind} /> : null}
        <span className="rounded-full bg-black/45 px-2 py-0.5 text-xs font-bold text-white">🔍 크게</span>
      </span>
      {zoom !== null ? <PhotoLightbox name={name} photos={photos} index={zoom} onClose={closeZoom} /> : null}
      {photos.length > 1 ? (
        <>
          <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-black/45 px-2 py-0.5 text-xs font-bold text-white">{index + 1} / {photos.length}</span>
          <button type="button" aria-label="이전 사진" onClick={() => swiper?.slidePrev()} className={navClass + " left-2"}>‹</button>
          <button type="button" aria-label="다음 사진" onClick={() => swiper?.slideNext()} className={navClass + " right-2"}>›</button>
        </>
      ) : null}
    </div>
  );
}
