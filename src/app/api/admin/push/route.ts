import { ADMIN_PUSH } from "@/features/push/domain/admin-push";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { getVapidPublicKey, sendPushToAdmins } from "@/features/push/server/push";
import { deleteAdminPushSubscription, saveAdminPushSubscription } from "@/features/push/server/admin-push-repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 관리자 앱 알림. 로그인한 관리자면 누구나 켤 수 있다. GET: 공개 키(없으면 빈 문자열 → 알림 기능 숨김). */
export async function GET() {
  const admin = await guardAdmin(null);
  if (admin instanceof Response) {
    return admin;
  }

  return apiSuccess({ publicKey: getVapidPublicKey() });
}

/** 이 기기에서 관리자 알림 켜기. body: PushSubscription.toJSON(). ?test=1 이면 켠 뒤 테스트 알림을 보낸다. */
export async function POST(request: Request) {
  const admin = await guardAdmin(null);
  if (admin instanceof Response) {
    return admin;
  }

  const body     = await readJsonBody(request);
  const keys     = typeof body.keys === "object" && body.keys !== null ? (body.keys as Record<string, unknown>) : {};
  const endpoint = body.endpoint;
  const p256dh   = keys.p256dh;
  const auth     = keys.auth;

  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > 2000
    || typeof p256dh !== "string" || p256dh.length > 200 || typeof auth !== "string" || auth.length > 100) {
    return apiFail("알림 정보를 확인하지 못했어요. 다시 시도해 주세요.");
  }

  await saveAdminPushSubscription(admin.adminId, { endpoint, p256dh, auth }, request.headers.get("user-agent") ?? "");
  if (new URL(request.url).searchParams.get("test") === "1") {
    await sendPushToAdmins(ADMIN_PUSH.TEST);
  }

  return apiSuccess(null, "관리자 알림을 켰어요.");
}

/** 이 기기에서 관리자 알림 끄기. body: { endpoint } */
export async function DELETE(request: Request) {
  const admin = await guardAdmin(null);
  if (admin instanceof Response) {
    return admin;
  }

  const endpoint = (await readJsonBody(request)).endpoint;
  if (typeof endpoint !== "string") {
    return apiFail("알림 정보를 확인하지 못했어요.");
  }

  await deleteAdminPushSubscription(admin.adminId, endpoint);

  return apiSuccess(null, "관리자 알림을 껐어요.");
}
