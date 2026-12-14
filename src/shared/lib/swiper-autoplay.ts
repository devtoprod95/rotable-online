import type { AutoplayOptions } from "swiper/types";

/**
 * 자동으로 넘어가는 Swiper 의 설정(랜딩의 사진·후기·서비스 화면 슬라이드가 같이 쓴다).
 * 손가락·마우스로 넘겨도 계속 이어지고, 마우스를 올려 두는 동안은 멈춘다. 끝에서는 처음으로 돌아간다(Swiper 에 rewind 를 함께 준다).
 * 움직임 줄이기(prefers-reduced-motion)를 켠 사람에게는 자동으로 넘기지 않는다. 브라우저에서만 부른다(Swiper 를 그린 뒤).
 */
export function autoplayOptions(delay: number): AutoplayOptions | false {
  if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }

  return { delay, disableOnInteraction: false, pauseOnMouseEnter: true };
}
