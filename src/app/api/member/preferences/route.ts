import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiServerError } from "@/features/system/server/api-error";
import { apiFail, apiRes, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { updateMemberPreferences } from "@/features/member/server/repository";
import { validatePreferenceEdit } from "@/features/auth/server/signup-validator";

/** 내 정보에서 선호 조건 수정(가입 폼의 선호 조건과 같은 항목). 이미 고른 중요 조건은 그대로 둔다. */
export async function PUT(request: Request) {
  const member = await guardMember([MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const form = await request.formData().catch(() => null);
  if (form === null) {
    return apiFail("잘못된 요청입니다.");
  }

  const checked = validatePreferenceEdit(form);
  if (!checked.ok) {
    return apiRes(false, Object.values(checked.errors)[0], { errors: checked.errors });
  }

  try {
    await updateMemberPreferences(member.id, checked.prefs);

    return apiSuccess(null, "선호 조건을 저장했어요.");
  } catch (error) {
    return apiServerError(error, { route: "/api/member/preferences", label: "선호 조건 수정 실패", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
  }
}
