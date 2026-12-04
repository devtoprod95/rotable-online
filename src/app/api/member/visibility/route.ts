import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { normalizeVisibility } from "@/features/member/domain/profile-visibility";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { updatePublicFields } from "@/features/member/server/repository";

/** 내 정보의 프로필 공개 설정. body(FormData): publicFields = 공개할 항목 key 여러 개(없으면 모두 비공개). 값은 바꾸지 않는다. */
export async function PUT(request: Request) {
  const member = await guardMember([MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const form = await request.formData().catch(() => null);
  if (form === null) {
    return apiFail("잘못된 요청입니다.");
  }

  const fields = normalizeVisibility(form.getAll("publicFields").map(String));

  return (await updatePublicFields(member.id, fields)) ? apiSuccess({ publicFields: fields }, "프로필 공개 설정을 저장했어요.") : apiFail("프로필을 찾을 수 없어요.", 404);
}
