/** 로그인 후 앱 화면의 메뉴. 하단 탭(모바일)과 상단 탭(PC)이 같은 목록을 쓴다. 문의는 내 정보 메뉴에 있다. */
export type NavIcon = "home" | "heart" | "receipt" | "user";

import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";

/** href: 누르면 가는 주소. section: 이 메뉴가 켜지는 주소 앞부분(매칭은 /matches 아래 탭 어디든 켜진다). */
export const NAV_ITEMS: { href: string; section: string; label: string; icon: NavIcon }[] = [
  { href: "/home",               section: "/home",    label: "홈",     icon: "home" },
  { href: MATCH_TAB_PATH.MUTUAL, section: "/matches", label: "매칭",   icon: "heart" }, // /matches 를 거쳐 다시 이동하지 않도록 기본 탭(서로 OK)으로 바로 간다
  { href: "/tickets",            section: "/tickets", label: "주문",   icon: "receipt" },
  { href: "/me",                 section: "/me",      label: "내 정보", icon: "user" },
];
