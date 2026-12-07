import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiServerError } from "@/features/system/server/api-error";
import { apiFail, apiRes, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { replacePrefPicks, updateMemberPreferences } from "@/features/member/server/repository";
import { checkPickKeys, previewPrefPickState } from "@/features/member/server/member-prefs";
import { validatePreferenceEdit } from "@/features/auth/server/signup-validator";

/**
 * 선호 조건 화면의 저장(한 번에): 선호 조건 + 중요 조건(picks).
 * 중요 조건은 이용권 결제가 확인된 승인 완료 회원만, 새 선호 조건으로 바뀐 후보 안에서 정해진 개수만큼 골라야 한다. 그 밖의 회원은 picks 를 무시한다.
 * 둘 다 먼저 확인하고 나서 저장하므로, 하나라도 틀리면 아무것도 바뀌지 않는다.
 */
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
    const state = member.status === MEMBER_STATUS.ACTIVE ? await previewPrefPickState(member.id, checked.prefs) : null;
    const picks = state !== null && state.paid && state.required > 0 ? checkPickKeys(state, form.getAll("picks").map(String)) : null;
    if (picks !== null && !picks.ok) {
      return apiRes(false, picks.message, { errors: { picks: picks.message } });
    }

    await updateMemberPreferences(member.id, checked.prefs);
    if (picks !== null) {
      await replacePrefPicks(member.id, picks.keys);
    }

    return apiSuccess(null, "선호 조건을 저장했어요.");
  } catch (error) {
    return apiServerError(error, { route: "/api/member/preferences", label: "선호 조건 수정 실패", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
  }
}
