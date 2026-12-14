"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { A11y, Autoplay, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/pagination";
import { autoplayOptions } from "@/shared/lib/swiper-autoplay";

const noopSubscribe = () => () => {};

export interface SwipePhoto {
  src:      string;
  alt:      string;
  caption?: string;
}

/**
 * 첫 화면·오프라인 소개의 사진 스와이프(Swiper, 회원 화면 소개 카드와 같은 라이브러리). 아래 점으로 몇 번째 사진인지 보여 준다.
 * ratio: 사진 칸 비율(Tailwind aspect 클래스). fit: cover 는 칸을 채우고, contain 은 후기 캡처처럼 잘리면 안 되는 이미지에 쓴다.
 * autoplay: 자동으로 넘기는 간격(밀리초). 주지 않으면 넘기지 않는다(후기처럼 읽는 글은 길게).
 * perView: 넓은 화면에서 한 번에 보여 줄 장수(모바일은 항상 1장). 후기처럼 PC 에서 옆이 비어 보이는 목록에 쓴다.
 */
export function PhotoSwiper({ photos, ratio = "aspect-[4/3]", fit = "cover", sizes, priority = false, perView, autoplay }: { photos: SwipePhoto[]; ratio?: string; fit?: "cover" | "contain"; sizes: string; priority?: boolean; autoplay?: number; perView?: { md: number; lg: number } }) {
  // Swiper 는 화면을 그릴 때 시각(new Date)을 읽어 미리 렌더링(Cache Components)에서 오류가 난다. 서버와 첫 화면은 첫 사진만 그리고, 브라우저에서 Swiper 로 바꾼다.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const slide   = (photo: SwipePhoto, index: number) => (
    <figure>
      <div className={`relative ${ratio} overflow-hidden rounded-3xl ${fit === "contain" ? "border border-brand-100 bg-white" : "bg-brand-100"}`}>
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          sizes={sizes}
          loading={priority && index === 0 ? "eager" : "lazy"}
          fetchPriority={priority && index === 0 ? "high" : "auto"}
          className={fit === "contain" ? "object-contain" : "object-cover"}
        />
      </div>
      {photo.caption ? <figcaption className="pt-2 text-center text-xs text-zinc-500">{photo.caption}</figcaption> : null}
    </figure>
  );

  if (!mounted) {
    // 점(페이지 표시) 자리만큼 아래를 비워 Swiper 로 바뀔 때 화면이 덜컹이지 않게 한다.
    return <div className="photo-swiper w-full min-w-0 pb-[1.25rem]">{slide(photos[0], 0)}</div>;
  }

  // 그리드·플렉스 안에서 Swiper 가 슬라이드 전체 폭만큼 부모를 늘리지 않게 min-w-0 상자로 감싼다(모바일에서 화면이 옆으로 넓어지던 원인).
  return (
    <div className="w-full min-w-0">
      <Swiper
        modules={[A11y, Autoplay, Pagination]}
        pagination={{ clickable: true }}
        autoplay={autoplay === undefined ? false : autoplayOptions(autoplay)}
        rewind
        spaceBetween={12}
        slidesPerView={1}
        breakpoints={perView ? { 768: { slidesPerView: perView.md }, 1024: { slidesPerView: perView.lg } } : undefined}
        className="photo-swiper overflow-hidden rounded-3xl"
        a11y={{ prevSlideMessage: "이전 사진", nextSlideMessage: "다음 사진", paginationBulletMessage: "{{index}}번째 사진" }}
      >
        {photos.map((photo, index) => (
          <SwiperSlide key={photo.src}>{slide(photo, index)}</SwiperSlide>
        ))}
      </Swiper>
    </div>
  );
}
