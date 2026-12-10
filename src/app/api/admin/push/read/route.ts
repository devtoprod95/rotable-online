import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { markAdminPushRead, markAllAdminPushRead } from "@/features/push/server/admin-push-repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 관리자 푸시 알림 읽음 처리(로그인한 관리자 본인의 알림만). 본문 { id } = 하나, { all: true } = 모두. 응답 data = { unread }: 남은 안 읽은 수(앱 뱃지 숫자). */
export async function POST(request: Request) {
  const admin = await guardAdmin(null);
  if (admin instanceof Response) {
    return admin;
  }

  const body = await readJsonBody(request);
  if (body.all === true) {
    return apiSuccess({ unread: await markAllAdminPushRead(admin.adminId) });
  }

  if (typeof body.id !== "number" || !Number.isSafeInteger(body.id) || body.id < 1) {
    return apiFail("알림 정보를 확인하지 못했어요.");
  }

  return apiSuccess({ unread: await markAdminPushRead(admin.adminId, body.id) });
}
