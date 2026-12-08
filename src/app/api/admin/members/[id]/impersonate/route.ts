import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { findMemberForAdmin } from "@/features/member/server/repository";
import { createSession } from "@/features/auth/server/session";
import { parseIdParam } from "@/shared/lib/route-id";

/**
 * 관리자 대행 로그인: 그 회원의 세션을 만들어 이 브라우저에서 회원 화면을 보게 한다(관리자 로그인은 그대로 유지).
 * 마지막 로그인 시각은 갱신하지 않고, 읽음 표시도 남기지 않는다. 정지·탈퇴 회원은 회원 화면에 들어갈 수 없으므로 막는다.
 */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBERS);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = await parseIdParam(params);
  const member = id !== null ? await findMemberForAdmin(id) : null;
  if (member === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (member.status === MEMBER_STATUS.SUSPENDED || member.status === MEMBER_STATUS.WITHDRAWN) {
    return apiFail("정지·탈퇴한 회원으로는 로그인할 수 없어요.", 409);
  }

  await createSession(member.id, { impersonated: true });

  return apiSuccess({ id: member.id }, `${member.name}님으로 로그인했어요.`);
}
