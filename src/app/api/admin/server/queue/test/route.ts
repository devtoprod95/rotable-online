import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { enqueue, queueMode } from "@/features/system/server/queue";

/** 테스트 작업 하나를 큐에 넣는다(최고관리자 전용). sync 는 바로 실행하고, redis 는 워커가 받아 처리하는지 확인하는 용도. */
export async function POST() {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  try {
    await enqueue("test-job");
  } catch (error) {
    return apiFail(queueMode() === "sync" ? "작업을 실행하지 못했어요." : `큐에 넣지 못했어요. ${error instanceof Error ? error.message : ""}`.trim(), 503);
  }

  return apiSuccess(null, queueMode() === "sync" ? "동기(sync) 모드라 바로 실행했어요." : "테스트 작업을 큐에 넣었어요. 잠시 후 완료 건수가 늘어요.");
}
