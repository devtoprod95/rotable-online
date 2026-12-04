import "server-only";
import { apiFail } from "@/lib/api-response";
import { canAccess, getCurrentAdmin, type CurrentAdmin } from "@/server/services/admin-session";
import type { AdminPageKey } from "@/domain/admin-pages";
import type { ManageResult } from "@/server/services/admin-manage";

/** 관리자 API 공통 확인. 통과하면 관리자, 아니면 응답(Response)을 돌려준다. page "super" 는 최고관리자 전용. */
/** page 가 null 이면 로그인한 관리자면 누구나(권한 항목 없이) 통과한다. */
export async function guardAdmin(page: AdminPageKey | "super" | null): Promise<CurrentAdmin | Response> {
  const admin = await getCurrentAdmin();
  if (admin === null) {
    return apiFail("관리자 로그인이 필요합니다.", 401);
  }

  if (page !== null && (page === "super" ? !admin.isSuper : !canAccess(admin, page))) {
    return apiFail("이 기능을 쓸 권한이 없습니다.", 403);
  }

  return admin;
}

export const manageResponse = (result: ManageResult, successMessage: string): Response =>
  result.ok ? Response.json({ success: true, message: successMessage, data: { id: result.id ?? null } }) : apiFail(result.message, result.status);
