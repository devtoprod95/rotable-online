import { SYSTEM_LOG_KIND, type SystemLogKind } from "@/domain/system";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { clearLogs } from "@/server/repositories/system";

/** 느린 쿼리 또는 서버 오류 기록을 모두 지운다(최고관리자 전용). 본문: { kind } */
export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const body = await request.json().catch(() => null);
  const kind = Object.values(SYSTEM_LOG_KIND).find((k) => k === body?.kind) as SystemLogKind | undefined;
  if (kind === undefined) {
    return apiFail("지울 기록 종류를 알 수 없습니다.", 400);
  }

  const count = await clearLogs(kind);

  return apiSuccess(null, `기록 ${count}건을 지웠어요.`);
}
