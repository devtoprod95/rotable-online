/**
 * route.ts 에서 요청 본문(JSON)을 읽는다. 본문이 없거나 JSON 이 아니거나 객체가 아니면 빈 객체를 돌려준다.
 * 값은 아직 검증 전이라 unknown 이다. 필드마다 typeof·Number 로 확인한 뒤 쓴다(검증 함수에 그대로 넘겨도 된다).
 */
export type JsonBody = Record<string, unknown>;

export async function readJsonBody(request: Request): Promise<JsonBody> {
  const body: unknown = await request.json().catch(() => null);

  return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as JsonBody) : {};
}
