/** 로그인 세션 쿠키 이름. 세션 서비스와 proxy(로그인 여부 빠른 확인)가 같은 값을 쓴다. */
export const SESSION_COOKIE = "session";

/**
 * 관리자 대행 로그인 표시 쿠키. 값은 "대행 중"이라는 표시일 뿐이고 아무 권한도 주지 않는다(대행 권한은 관리자 로그인과 회원 세션이 따로 가진다).
 * 대행 세션을 만들 때 함께 만들고, 회원이 직접 로그인하거나 로그아웃하면 지운다.
 */
export const IMPERSONATION_COOKIE = "impersonation";

/**
 * 관리자 대행 로그인 멀티 로그인. 브라우저의 쿠키는 모든 탭이 같이 쓰므로, 회원 세션 쿠키(session) 하나로는 탭마다 다른 회원이 될 수 없다.
 * 그래서 대행 세션을 만들 때 회원별 쿠키(imp_{회원id}, 값은 "토큰.만료시각", httpOnly)도 따로 보관한다.
 * 각 탭은 자기 회원 번호를 sessionStorage 에 들고 있고, 탭이 보내는 모든 요청에 IMPERSONATION_HEADER 로 실어 보낸다.
 * 서버는 그 번호의 imp_ 쿠키로 회원을 확인한다. 그래서 다른 탭이 session 쿠키를 바꿔 놓아도 이 탭은 로그인이 풀리지 않는다.
 * 헤더가 없는 요청(새로고침·주소 직접 입력)을 위해 탭이 다시 보일 때 전환 주소를 불러 session 쿠키도 자기 회원의 것으로 되돌린다.
 */
export const IMPERSONATION_SESSION_PREFIX = "imp_";
export const IMPERSONATION_SWITCH_PATH    = "/api/auth/impersonate-switch";
export const IMPERSONATION_HEADER         = "x-impersonation-member";
export const IMPERSONATION_STORAGE_KEY    = "impersonation.member";
