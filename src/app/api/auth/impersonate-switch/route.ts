import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { switchImpersonation } from "@/features/auth/server/session";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 관리자 대행 로그인 멀티 탭: 이 탭이 대행 중인 회원으로 session 쿠키를 되돌린다. body: { memberId }
 * 그 회원으로 대행 로그인했을 때 이 브라우저에 보관된 쿠키가 있어야 하고, 관리자가 대행 로그인한 적 없는 회원으로는 바꿀 수 없다.
 */
export async function POST(request: Request) {
  const body     = await readJsonBody(request);
  const memberId = Number(body?.memberId);

  if (!Number.isInteger(memberId) || memberId < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const result = await switchImpersonation(memberId);

  return result === "ok" ? apiSuccess(null, "대행 중인 회원으로 돌아왔어요.") : apiFail("이 회원의 대행 로그인이 끝났어요. 관리자 화면에서 다시 로그인해 주세요.", 409);
}
