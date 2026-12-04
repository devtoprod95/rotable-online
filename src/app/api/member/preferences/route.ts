import { MEMBER_STATUS } from "@/domain/member-options";
import { reportError } from "@/server/error-report";
import { apiFail, apiRes, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { updateMemberPreferences } from "@/server/repositories/member";
import { validatePreferenceEdit } from "@/server/validators/signup";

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
    console.error("선호 조건 수정 실패", error);
    await reportError(error, { where: "요청", route: "/api/member/preferences", extra: "선호 조건 수정 실패" });

    return apiFail("저장하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
