/** 로그인 세션 쿠키 이름. 세션 서비스와 proxy(로그인 여부 빠른 확인)가 같은 값을 쓴다. */
export const SESSION_COOKIE = "session";

/**
 * 관리자 대행 로그인 표시 쿠키. 값은 "대행 중"이라는 표시일 뿐이고 아무 권한도 주지 않는다(대행 권한은 관리자 로그인과 회원 세션이 따로 가진다).
 * 대행 세션을 만들 때 함께 만들고, 회원이 직접 로그인하거나 로그아웃하면 지운다.
 */
export const IMPERSONATION_COOKIE = "impersonation";
