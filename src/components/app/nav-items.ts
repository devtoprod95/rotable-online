/** 로그인 후 앱 화면의 메뉴. 하단 탭(모바일)과 상단 탭(PC)이 같은 목록을 쓴다. 문의는 내 정보 메뉴에 있다. */
export type NavIcon = "home" | "heart" | "receipt" | "user";

export const NAV_ITEMS: { href: string; label: string; icon: NavIcon }[] = [
  { href: "/home",    label: "홈",     icon: "home" },
  { href: "/matches", label: "매칭",   icon: "heart" },
  { href: "/tickets", label: "주문",   icon: "receipt" },
  { href: "/me",      label: "내 정보", icon: "user" },
];
