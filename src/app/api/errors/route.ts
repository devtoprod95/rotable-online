import { isIgnorableClientError } from "@/features/system/lib/error-filter";
import { reportError } from "@/features/system/server/error-report";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 화면(브라우저)에서 난 처리하지 못한 오류 보고. 회원·관리자 화면의 오류 화면(error.tsx)이 보낸다. 로그인 없이 받으므로
 * 짧은 문자열만 받고(메시지 300자·경로 200자), 같은 오류는 reportError 가 10분에 한 번만 보낸다. 응답 내용은 없다.
 * body: { message, digest?, path, area: "site" | "admin" }
 */
export async function POST(request: Request) {
  const body    = await readJsonBody(request);
  const text    = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");
  const message = text(body?.message, 300);
  const path    = text(body?.path, 200).split("?")[0];
  const digest  = text(body?.digest, 50);
  const area    = body?.area === "admin" ? "관리자 화면" : "회원 화면";

  const error = Object.assign(new Error(message), { name: "ClientError", stack: "", digest });
  if (message !== "" && !isIgnorableClientError(error)) {
    await reportError(error, { where: area, path, extra: digest ? `digest ${digest}` : undefined });
  }

  return new Response(null, { status: 204 });
}
