import { cookies } from "next/headers";
import { ADMIN_PUSH } from "@/features/push/domain/admin-push";
import { apiRes, apiFail, apiSuccess } from "@/shared/lib/api-response";
import { adminPushAfterResponse } from "@/features/push/server/push";
import { signup } from "@/features/auth/server/auth";
import { validateSignup } from "@/features/auth/server/signup-validator";
import { VISIT_COOKIE } from "@/features/marketing/domain/traffic-source";
import { findVisitId } from "@/features/marketing/server/traffic";
import { apiServerError } from "@/features/system/server/api-error";

/** 사진 8장(2 + 최대 4 + 신분증 1 + 직업 증명 1) × 1MB(LIMITS.PHOTO_MAX_BYTES) 보다 넉넉하게 잡은 값(예전 5MB 기준)에 필드 여유를 더한 요청 크기 상한 */
const MAX_BODY_BYTES = 45 * 1024 * 1024;

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) {
    return apiFail("요청 크기가 너무 큽니다. 사진 크기를 줄여 주세요.", 413);
  }

  const form = await request.formData().catch(() => null);
  if (form === null) {
    return apiFail("잘못된 요청입니다.");
  }

  const validated = validateSignup(form);
  if (!validated.ok) {
    return apiRes(false, Object.values(validated.errors)[0], { errors: validated.errors });
  }

  try {
    const visitId = await findVisitId((await cookies()).get(VISIT_COOKIE)?.value); // 유입 경로: 가입 직전 홈 접속 기록
    const result = await signup(validated.input, visitId);

    if (result.ok) {
      adminPushAfterResponse(ADMIN_PUSH.SIGNUP); // 운영진에게: 심사할 회원이 생김
    }

    return result.ok ? apiSuccess(null, "가입이 완료되었습니다.") : apiFail(result.message, result.status);
  } catch (error) {
    // 사진 저장(Firebase) 실패 등. 올라간 사진은 storePhotos 가 지웠다. 기록·알림을 남기고 회원에게는 다시 시도하라고 안내한다
    return apiServerError(error, { route: "/api/auth/signup", label: "회원가입 실패", message: "가입을 마치지 못했어요. 입력한 내용은 그대로 있으니 잠시 후 다시 시도해 주세요." });
  }
}
