"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { A11y, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import "swiper/css/pagination";

// Swiper 옵션은 렌더마다 새로 만들지 않는다(바뀐 것으로 보고 다시 설정하면 넘기는 중에 끊긴다).
/** 사진 영역을 가리키는 클래스. 바깥 소개 목록의 noSwipingSelector 가 같은 값을 쓴다. */
export const PHOTO_ZONE_CLASS = "intro-photo-zone";

/** 사진 칸 크기. 모든 카드·화면 폭에서 같은 비율(4:5)이고, 너무 커지지 않게 최대 높이를 둔다. 사진은 칸을 채우도록 잘린다. */
const PHOTO_BOX = "aspect-[4/5] max-h-[26rem] w-full";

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
 * 사진 칸은 모든 카드에서 같은 크기(PHOTO_BOX: 4:5 비율, 최대 높이)이고, 사진은 칸을 채우도록 잘린다. 지금 사진 번호와 점(pagination)을 보여 준다.
 * 넘기는 목록 안의 다른 카드(아직 안 보이는 칸)에서 크기를 잘못 재지 않도록 observer·observeParents 로 칸 크기가 바뀌면 다시 잰다.
 * children 은 사진 위에 겹쳐 보여 줄 내용(이름·나이)이다.
 * 소개 카드 목록(IntroductionCarousel) 안에서도 쓴다. 두 스와이프가 섞이지 않게, 바깥 목록이 이 영역(PHOTO_ZONE_CLASS)의 터치를 무시하게 한다(바깥 목록의 noSwipingSelector).
 * 주의: swiper-no-swiping 클래스를 이 안쪽 Swiper 의 조상에 달면 안쪽 Swiper 도 터치를 무시해서 모바일에서 사진이 안 넘어간다.
 * 즉 사진 위에서 밀면 사진만 넘어가고(끝 사진에서도 다음 분으로 넘어가지 않는다), 다음 분은 사진 아래나 위쪽 이전·다음 버튼으로 넘긴다.
 * 사진은 지금 장과 다음 장까지만 불러온다.
 */
export function IntroPhotoSwiper({ name, photoIds, children }: { name: string; photoIds: number[]; children?: ReactNode }) {
  const [swiper, setSwiper]   = useState<SwiperInstance | null>(null);
  const [index, setIndex]     = useState(0);
  const [reached, setReached] = useState(0);

  if (photoIds.length === 0) {
    return (
      <div className={`relative flex ${PHOTO_BOX} items-center justify-center overflow-hidden rounded-2xl bg-brand-50 text-5xl`} role="img" aria-label={`${name}님 사진 없음`}>
        <span aria-hidden="true">💌</span>
        {children}
      </div>
    );
  }

  const navClass = "absolute top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-lg text-white group-hover:flex";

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
        {photoIds.map((id, i) => (
          <SwiperSlide key={id} className="relative !h-full">
            {i <= reached + 1 ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/photos/${id}`} alt={`${name}님 사진 ${i + 1}`} className="absolute inset-0 h-full w-full object-cover object-[center_25%]" draggable={false} decoding="async" />
            ) : null}
          </SwiperSlide>
        ))}
      </Swiper>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 via-black/20 to-transparent px-4 pb-6 pt-12 text-white">{children}</div>
      {photoIds.length > 1 ? (
        <>
          <span className="pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-black/45 px-2 py-0.5 text-xs font-bold text-white">{index + 1} / {photoIds.length}</span>
          <button type="button" aria-label="이전 사진" onClick={() => swiper?.slidePrev()} className={navClass + " left-2"}>‹</button>
          <button type="button" aria-label="다음 사진" onClick={() => swiper?.slideNext()} className={navClass + " right-2"}>›</button>
        </>
      ) : null}
    </div>
  );
}
