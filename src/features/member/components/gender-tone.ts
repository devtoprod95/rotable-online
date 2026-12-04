import type { Gender } from "@/features/member/domain/member-options";

/**
 * 성별에 따른 색(여자=로즈, 남자=하늘). 회원 화면에서 성별을 색으로 구분하는 곳이 같이 쓴다(헤더의 내 정보 알약, 소개받은 분의 프로필).
 * 색은 여기 한 곳에서만 정한다.
 */
export const GENDER_TONE: Record<Gender, { pill: string; cell: string; label: string; chip: string; box: string; title: string }> = {
  F: {
    pill:  "border-rose-200 bg-rose-50 text-rose-600",
    cell:  "bg-rose-50",
    label: "text-rose-600/70",
    chip:  "bg-rose-50 text-rose-700",
    box:   "bg-rose-50",
    title: "text-rose-600",
  },
  M: {
    pill:  "border-sky-200 bg-sky-50 text-sky-600",
    cell:  "bg-sky-50",
    label: "text-sky-600/70",
    chip:  "bg-sky-50 text-sky-700",
    box:   "bg-sky-50",
    title: "text-sky-600",
  },
};
