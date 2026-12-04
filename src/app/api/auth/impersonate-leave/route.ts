import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { isImpersonating, leaveImpersonation } from "@/features/auth/server/session";

/** 관리자 대행 로그인을 끝낸다: 회원 세션과 대행 표시를 지운다. 대행 중이 아니면 거절한다(회원 로그아웃은 /api/auth/logout). */
export async function POST() {
  if (!(await isImpersonating())) {
    return apiFail("대행 로그인 중이 아니에요.", 409);
  }

  await leaveImpersonation();

  return apiSuccess(null, "대행 로그인을 마쳤어요.");
}
