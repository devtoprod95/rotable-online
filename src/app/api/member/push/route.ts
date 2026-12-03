import { MEMBER_STATUS } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { getVapidPublicKey } from "@/server/push";
import { deletePushSubscription, savePushSubscription } from "@/server/repositories/push";
import { isImpersonating } from "@/server/services/session";

/** 알림을 켤 수 있는 회원: 심사 대기(승인 결과 알림)·승인 완료·승인 거절. 정지·탈퇴는 로그인할 수 없다. */
const ALLOWED = [MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE, MEMBER_STATUS.REJECTED];

/** 브라우저가 구독할 때 쓰는 공개 키. 서버에 키가 없으면 빈 문자열(알림 기능을 숨긴다). */
export async function GET() {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
  }

  return apiSuccess({ publicKey: getVapidPublicKey() });
}

/** 이 기기에서 알림 켜기. body: 브라우저 PushSubscription.toJSON() = { endpoint, keys: { p256dh, auth } } */
export async function POST(request: Request) {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
  }

  // 관리자 대행 로그인 중에 켜면 관리자 기기로 회원의 알림이 가게 된다.
  if (await isImpersonating()) {
    return apiFail("대행 로그인 중에는 알림을 켤 수 없어요.", 403);
  }

  const body     = await request.json().catch(() => null);
  const endpoint = body?.endpoint;
  const p256dh   = body?.keys?.p256dh;
  const auth     = body?.keys?.auth;

  if (typeof endpoint !== "string" || !endpoint.startsWith("https://") || endpoint.length > 2000
    || typeof p256dh !== "string" || p256dh.length > 200 || typeof auth !== "string" || auth.length > 100) {
    return apiFail("알림 정보를 확인하지 못했어요. 다시 시도해 주세요.");
  }

  await savePushSubscription(member.id, { endpoint, p256dh, auth }, request.headers.get("user-agent") ?? "");

  return apiSuccess(null, "알림을 켰어요.");
}

/** 이 기기에서 알림 끄기. body: { endpoint } */
export async function DELETE(request: Request) {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
  }

  const endpoint = (await request.json().catch(() => null))?.endpoint;
  if (typeof endpoint !== "string") {
    return apiFail("알림 정보를 확인하지 못했어요.");
  }

  await deletePushSubscription(member.id, endpoint);

  return apiSuccess(null, "알림을 껐어요.");
}
