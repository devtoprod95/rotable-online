/**
 * 로컬 테스트용 고정 계정. '테스트 데이터 채우기' 버튼이 채우고, 서버 검증은 개발 환경에서만 이 비밀번호를 허용한다.
 * 운영(NODE_ENV=production)에서는 어디에서도 쓰이지 않는다.
 */
export const DUMMY_PHONE    = "01025466499";
export const DUMMY_PASSWORD = "1234";

export function isDummyAccount(phone: string | null, password: string): boolean {
  return process.env.NODE_ENV !== "production" && phone === DUMMY_PHONE && password === DUMMY_PASSWORD;
}
