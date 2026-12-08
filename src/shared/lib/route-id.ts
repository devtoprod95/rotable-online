/**
 * 동적 경로의 [id] 를 양의 정수로 읽는다. 숫자가 아니거나 1 보다 작으면 null.
 * route.ts 가 쓴다: const id = await parseIdParam(params); if (id === null) return apiFail(..., 404);
 */
export async function parseIdParam(params: Promise<{ id: string }>): Promise<number | null> {
  const id = Number((await params).id);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
