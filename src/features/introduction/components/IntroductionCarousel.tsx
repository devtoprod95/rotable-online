"use client";

import { useState, type ReactNode } from "react";
import { A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperInstance } from "swiper";
import "swiper/css";
import { IntroductionCard } from "@/features/introduction/components/IntroductionCard";
import { PHOTO_ZONE_CLASS } from "@/features/introduction/components/IntroPhotoSwiper";
import type { IntroProfile } from "@/features/introduction/server/repository";

/** 받은 소개: 카드마다 매칭 희망·패스 버튼이 있는 IntroductionCard 를 넘겨 본다. locked 면 버튼 대신 안내(매칭권 미구매). */
export function IntroductionCarousel({ items, year, locked = false }: { items: { id: number; profile: IntroProfile | null }[]; year: number; locked?: boolean }) {
  return <ProfileCarousel slides={items.map((item) => ({ key: item.id, content: <IntroductionCard id={item.id} profile={item.profile} year={year} locked={locked} /> }))} />;
}

/**
 * 매칭 탭의 프로필을 한 분씩 좌우로 넘겨 보는 목록(Swiper). 위에 "2 / 5"와 이전·다음 버튼, 아래에 점을 보여 준다.
 * 받은 소개·서로 OK·나를 선택한 분·내가 선택한 분이 모두 이 모양을 쓴다(매칭 탭 UI 통일). 카드 내용은 각 탭이 만들어 넘긴다.
 * 카드 안의 사진을 밀면 사진이 넘어가고, 사진 밖(이름·소개글)을 밀면 다음 분으로 넘어간다. OK·패스는 스와이프로 정하지 않고 버튼과 확인으로만 한다.
 * 높이는 자바스크립트로 재지 않는다(autoHeight 없음). 가장 긴 카드에 맞춰 자연스럽게 정해지고, 자기소개를 펼쳐도 아래 점·버튼과 겹치지 않는다.
 */
export function ProfileCarousel({ slides }: { slides: { key: number; content: ReactNode }[] }) {
  const items               = slides;
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [index, setIndex]   = useState(0);

  return (
    <div className="flex flex-col gap-3">
      {items.length > 1 ? (
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-zinc-700">{index + 1} <span className="text-zinc-400">/ {items.length}</span></p>
            <p className="text-[11px] text-zinc-400">사진은 옆으로 넘기고, 사진 아래를 밀면 다음 분이에요</p>
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="이전 분" disabled={index === 0} onClick={() => swiper?.slidePrev()} className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-600 disabled:opacity-30">‹</button>
            <button type="button" aria-label="다음 분" disabled={index === items.length - 1} onClick={() => swiper?.slideNext()} className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-600 disabled:opacity-30">›</button>
          </div>
        </div>
      ) : null}

      <Swiper
        modules={[A11y]}
        onSwiper={setSwiper}
        onSlideChange={(s) => setIndex(s.activeIndex)}
        spaceBetween={16}
        threshold={10}
        noSwipingSelector={`.${PHOTO_ZONE_CLASS}`}
        className="w-full"
      >
        {items.map((item) => (
          <SwiperSlide key={item.key} className="!h-auto">{item.content}</SwiperSlide>
        ))}
      </Swiper>

      {items.length > 1 ? (
        <div className="flex justify-center gap-1.5" aria-hidden="true">
          {items.map((item, i) => (
            <span key={item.key} className={"h-1.5 rounded-full transition-all " + (i === index ? "w-4 bg-brand-500" : "w-1.5 bg-brand-100")} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
