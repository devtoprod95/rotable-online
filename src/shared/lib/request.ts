/**
 * 화면에서 API 를 부르는 공통 처리. 응답 모양은 서버의 apiRes()({ success, message, data })와 같다.
 * 예외를 던지지 않는다: 연결이 끊기면 ok=false·status=0 과 NETWORK_ERROR_MESSAGE 를 돌려준다.
 * 실패 문구는 서버가 준 message 를 먼저 쓰고, 없으면 fallback(기본: 상태 코드가 붙은 서버 오류 문구)을 쓴다.
 * 관리자 화면은 진행 표시가 붙은 adminRequest(features/admin/lib/admin-fetch.ts)를, 회원 화면은 request 를 쓴다.
 */
export const NETWORK_ERROR_MESSAGE = "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.";

export const serverErrorMessage = (status: number): string => `서버에서 오류가 났어요. (${status})`;

export interface RequestResult<T> {
  ok:      boolean;
  status:  number;   // 0 = 연결 실패(응답 없음)
  message: string;   // 서버 message. 없으면 성공은 "", 실패는 fallback
  data:    T | null;
}

export interface RequestOptions extends RequestInit {
  json?:     unknown; // 주면 JSON 으로 보낸다(Content-Type 과 body 를 채운다)
  fallback?: string;  // 실패했는데 서버 message 가 없을 때 보여 줄 문구
}

/** 보낼 RequestInit 을 만든다(json·fallback 은 fetch 에 넘기지 않는다). */
export function toInit(options: RequestOptions): RequestInit {
  const { json, ...init } = options;
  delete (init as RequestOptions).fallback;

  return json === undefined ? init : { ...init, headers: { "Content-Type": "application/json", ...init.headers }, body: JSON.stringify(json) };
}

/** send 로 요청을 보내고 결과를 RequestResult 로 바꾼다. */
export async function readResult<T>(send: () => Promise<Response>, fallback?: string): Promise<RequestResult<T>> {
  try {
    const res  = await send();
    const body = (await res.json().catch(() => null)) as { message?: string; data?: T } | null;

    return { ok: res.ok, status: res.status, message: body?.message ?? (res.ok ? "" : fallback ?? serverErrorMessage(res.status)), data: body?.data ?? null };
  } catch {
    return { ok: false, status: 0, message: NETWORK_ERROR_MESSAGE, data: null };
  }
}

/** 회원 화면용 요청. */
export const request = <T = unknown>(url: string, options: RequestOptions = {}): Promise<RequestResult<T>> =>
  readResult<T>(() => fetch(url, toInit(options)), options.fallback);
