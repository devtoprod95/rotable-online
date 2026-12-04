import "server-only";
import { apiFail } from "@/shared/lib/api-response";
import { reportError } from "@/features/system/server/error-report";

/**
 * API 의 예상하지 못한 오류(catch 로 잡은 예외)를 한 번에 처리한다: 서버 로그 + 운영진 텔레그램(reportError) + 사용자에게 500 안내.
 * 사용자 잘못(입력·조건)은 여기로 오지 않는다. 그런 경우는 apiFail(4xx) 로 바로 돌려준다.
 * catch 로 잡지 않고 그대로 던진 오류는 전역 훅(instrumentation onRequestError)이 같은 reportError 로 보낸다.
 *
 * 사용: } catch (error) { return apiServerError(error, { route: "/api/member/photos", label: "사진 수정 실패", message: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }); }
 */
export async function apiServerError(error: unknown, { route, label, message = "처리하지 못했어요. 잠시 후 다시 시도해 주세요." }: { route: string; label: string; message?: string }): Promise<Response> {
  console.error(label, error);
  await reportError(error, { where: "요청", route, extra: label });

  return apiFail(message, 500);
}
