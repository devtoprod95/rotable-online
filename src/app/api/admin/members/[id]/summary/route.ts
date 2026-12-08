import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { buildMemberSummary } from "@/features/member/server/member-summary";
import { parseIdParam } from "@/shared/lib/route-id";

/** 회원 목록 "상세 보기" 모달용 읽기 전용 요약. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBERS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const summary = await buildMemberSummary(id);

  return summary === null ? apiFail("회원을 찾을 수 없습니다.", 404) : apiSuccess(summary);
}
