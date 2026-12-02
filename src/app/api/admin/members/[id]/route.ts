import { ADMIN_PAGE } from "@/domain/admin-pages";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { updateMemberProfile } from "@/server/repositories/member";
import { validateMemberEdit } from "@/server/validators/member-edit";

/** 회원의 프로필·선호 조건 수정. body: MemberEditInput(JSON) */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_EDIT);
  if (admin instanceof Response) {
    return admin;
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const checked = validateMemberEdit(await request.json().catch(() => null));
  if (!checked.ok) {
    return apiFail(checked.message);
  }

  return (await updateMemberProfile(id, checked.value)) ? apiSuccess(null, "저장했어요.") : apiFail("회원을 찾을 수 없습니다.", 404);
}
