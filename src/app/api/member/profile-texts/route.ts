import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiServerError } from "@/features/system/server/api-error";
import { apiFail, apiRes, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { parseProfileTexts } from "@/features/member/domain/profile-text-form";
import type { FieldErrors } from "@/features/member/domain/preference-form";
import { updateProfileTexts } from "@/features/member/server/repository";

/** 내 정보의 "소개 글 수정": 소개 세 문항만 고친다. 심사 대기·승인 완료 회원만(승인 거절된 회원은 다시 등록한다). */
export async function PUT(request: Request) {
  const member = await guardMember([MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const form = await request.formData().catch(() => null);
  if (form === null) {
    return apiFail("잘못된 요청입니다.");
  }

  const errors: FieldErrors = {};
  const texts               = parseProfileTexts(form, errors);
  if (Object.keys(errors).length > 0) {
    return apiRes(false, Object.values(errors)[0], { errors });
  }

  try {
    await updateProfileTexts(member.id, texts);

    return apiSuccess(null, "소개 글을 저장했어요.");
  } catch (error) {
    return apiServerError(error, { route: "/api/member/profile-texts", label: "소개 글 수정 실패", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
  }
}
