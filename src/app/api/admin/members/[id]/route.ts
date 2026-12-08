import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { updateMemberProfile } from "@/features/member/server/repository";
import { validateMemberEdit } from "@/features/member/server/member-edit";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 회원의 프로필·선호 조건 수정. body: MemberEditInput(JSON) */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_EDIT);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const checked = validateMemberEdit(await readJsonBody(request));
  if (!checked.ok) {
    return apiFail(checked.message);
  }

  return (await updateMemberProfile(id, checked.value)) ? apiSuccess(null, "저장했어요.") : apiFail("회원을 찾을 수 없습니다.", 404);
}
