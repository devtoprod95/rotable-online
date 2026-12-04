/**
 * 표준 API 응답. rotable 의 apiRes() 에 대응한다.
 * 성공/실패 모두 { success, message, data } 형태이고 HTTP 상태코드를 함께 보낸다.
 */

export interface ApiBody<T> {
  success: boolean;
  message: string;
  data:    T | null;
}

export function apiRes<T>(
  success: boolean,
  message: string,
  data:    T | null = null,
  status:  number   = success ? 200 : 400,
): Response {
  const body: ApiBody<T> = { success, message, data };

  return Response.json(body, { status });
}

export const apiSuccess = <T>(data: T | null = null, message = "ok"): Response =>
  apiRes(true, message, data);

export const apiFail = (message: string, status = 400): Response =>
  apiRes(false, message, null, status);
