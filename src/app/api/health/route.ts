/** Railway 헬스체크용. DB 에 접근하지 않는다. */
export async function GET() {
  return Response.json({ ok: true });
}
