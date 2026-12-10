import { redirect } from "next/navigation";
import { PICKS_PATH } from "@/features/member/domain/pref-items";

/** 예전 "선호 조건 고르기" 주소. 지금은 선호 조건 한 화면(PREFERENCES_PATH)의 선호 조건 칸으로 넘긴다(알림·저장된 링크 호환). */
export default function PicksPage() {
  redirect(PICKS_PATH);
}
