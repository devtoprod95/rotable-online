import { ADMIN_PUSH } from "@/features/push/domain/admin-push";
import { apiServerError } from "@/features/system/server/api-error";
import { apiFail, apiRes, apiSuccess } from "@/shared/lib/api-response";
import { adminPushAfterResponse } from "@/features/push/server/push";
import { reapply } from "@/features/auth/server/auth";
import { getCurrentMember } from "@/features/auth/server/session";
import { validateReapply } from "@/features/auth/server/signup-validator";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";

/** 사진 8장(2 + 최대 4 + 신분증 1 + 직업 증명 1) × 1MB(LIMITS.PHOTO_MAX_BYTES) 보다 넉넉하게 잡은 값(예전 5MB 기준)에 필드 여유를 더한 요청 크기 상한 */
const MAX_BODY_BYTES = 45 * 1024 * 1024;
const MESSAGE_MAX    = 500;

/**
 * 승인 거절된 회원의 처음부터 다시 등록. 가입 폼과 같은 항목(프로필·선호 조건·사진)을 multipart 로 받는다.
 * 기존 사진은 모두 지우고 새 사진으로 바꾸며, 회원은 심사 대기로 돌아간다. 선택 항목 message: 운영진에게 남기는 말(보완한 내용).
 */
export async function POST(request: Request) {
  const member = await getCurrentMember();
  if (member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  if (member.status !== MEMBER_STATUS.REJECTED) {
    return apiFail("승인이 거절된 상태일 때만 다시 등록할 수 있어요.", 409);
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) {
    return apiFail("요청 크기가 너무 큽니다. 사진 크기를 줄여 주세요.", 413);
  }

  const form = await request.formData().catch(() => null);
  if (form === null) {
    return apiFail("잘못된 요청입니다.");
  }

  const message = String(form.get("message") ?? "").trim();
  if (message.length > MESSAGE_MAX) {
    return apiFail(`운영진에게 남기는 말은 ${MESSAGE_MAX}자 이내로 적어 주세요.`);
  }

  const validated = validateReapply(form);
  if (!validated.ok) {
    return apiRes(false, Object.values(validated.errors)[0], { errors: validated.errors });
  }

  try {
    const result = await reapply(member.id, member.phone, validated.input, message);

    if (result.ok) {
      adminPushAfterResponse(ADMIN_PUSH.REAPPLY); // 운영진에게: 다시 심사할 회원이 생김
    }

    return result.ok ? apiSuccess(null, "다시 승인을 요청했어요.") : apiFail(result.message, result.status);
  } catch (error) {
    return apiServerError(error, { route: "/api/member/reapply", label: "재등록 실패", message: "요청을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
  }
}
