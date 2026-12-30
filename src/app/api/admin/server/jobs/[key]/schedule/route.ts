import { guardAdmin } from "@/features/admin/server/admin-api";
import { isSystemJobKey } from "@/features/system/domain/system";
import { setJobSchedule } from "@/features/system/server/repository";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 최고관리자가 작업별 자동 실행을 켜거나 끈다. 같은 요청이 반복돼도 상태가 뒤집히지 않는다. */
export async function PUT(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const { key } = await params;
  if (!isSystemJobKey(key)) {
    return apiFail("작업을 찾을 수 없어요.", 404);
  }

  const { enabled } = await readJsonBody(request);
  if (typeof enabled !== "boolean") {
    return apiFail("자동 실행을 켤지 끌지 선택해 주세요.");
  }

  await setJobSchedule(key, enabled);

  return apiSuccess({ enabled }, enabled ? "자동 실행을 켰어요." : "자동 실행을 껐어요.");
}
