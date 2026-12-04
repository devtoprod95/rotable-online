/**
 * 휴대폰 번호를 숫자만 남겨 정규화한다. 010/011/016/017/018/019 로 시작하는 10~11자리만 허용한다.
 * 가입·로그인이 같은 규칙을 쓰도록 이 함수 한 곳에서만 판정한다.
 */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");

  return /^01[016789]\d{7,8}$/.test(digits) ? digits : null;
}
