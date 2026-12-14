"use client";

import { Children, useState, useSyncExternalStore, type ReactNode } from "react";
import { A11y, Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/pagination";
import { autoplayOptions } from "@/shared/lib/swiper-autoplay";

const noopSubscribe = () => () => {};

const AUTOPLAY_MS = 4500; // 화면 한 장과 설명을 읽을 시간

/**
 * 메인 화면 "이렇게 소개받아요"의 서비스 화면 넘기기(Swiper, PhotoSwiper 와 같은 라이브러리). 아래 점으로 몇 번째 화면인지 보여 준다.
 * 모바일은 한 장 + 다음 장이 살짝 보이게(넘길 수 있다는 신호), sm 두 장, lg 세 장. 슬라이드 내용은 서버에서 그린 그대로 받는다.
 */
export function ScreenSwiper({ children }: { children: ReactNode }) {
  // Swiper 는 미리 렌더링(Cache Components)에서 시각을 읽어 오류가 난다(PhotoSwiper 와 같은 이유). 서버와 첫 화면은 첫 장만 그린다.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const slides  = Children.toArray(children);
  const [dots, setDots] = useState<HTMLDivElement | null>(null); // 점은 슬라이드 밖 아래 줄에 따로 둔다(설명 글자와 겹치지 않게)

  if (!mounted) {
    return <div className="w-full min-w-0 pb-[2rem]"><div className="mx-auto max-w-[300px]">{slides[0]}</div></div>;
  }

  return (
    <div className="w-full min-w-0">
      <Swiper
        key={dots ? "dots" : "none"}
        modules={[A11y, Autoplay, Pagination]}
        pagination={dots ? { el: dots, clickable: true } : false}
        autoplay={autoplayOptions(AUTOPLAY_MS)}
        rewind
        spaceBetween={16}
        slidesPerView={1.2}
        centeredSlides
        breakpoints={{ 640: { slidesPerView: 2.2, centeredSlides: false }, 1024: { slidesPerView: 3, centeredSlides: false } }}
        className="screen-swiper"
        a11y={{ prevSlideMessage: "이전 화면", nextSlideMessage: "다음 화면", paginationBulletMessage: "{{index}}번째 화면" }}
      >
        {slides.map((slide, index) => <SwiperSlide key={index}>{slide}</SwiperSlide>)}
      </Swiper>
      <div ref={setDots} className="screen-swiper-dots mt-5 flex justify-center gap-1.5" />
    </div>
  );
}
