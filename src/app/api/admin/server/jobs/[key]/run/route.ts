import { isSystemJobKey } from "@/domain/system";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { runJob } from "@/server/services/system-job";

/** 예약 작업을 지금 실행한다(최고관리자 전용). */
export async function POST(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const key = (await params).key;
  if (!isSystemJobKey(key)) {
    return apiFail("작업을 찾을 수 없습니다.", 404);
  }

  const result = await runJob(key, "manual");

  return result.ok ? apiSuccess(null, result.message) : apiFail(result.message, 409);
}
