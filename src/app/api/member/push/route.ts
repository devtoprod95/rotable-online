import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { getVapidPublicKey } from "@/features/push/server/push";
import { deletePushSubscription, savePushSubscription } from "@/features/push/server/push-repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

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

/**
 * 이 기기에서 알림 켜기. body: PushSubscription.toJSON() = { endpoint, keys: { p256dh, auth } }
 * 대행 로그인 중에도 켤 수 있다(시험용. 그 기기로 회원의 알림이 간다).
 */
export async function POST(request: Request) {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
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

  await savePushSubscription(member.id, { endpoint, p256dh, auth }, request.headers.get("user-agent") ?? "");

  return apiSuccess(null, "알림을 켰어요.");
}

/** 이 기기에서 알림 끄기. body: { endpoint } */
export async function DELETE(request: Request) {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
  }

  const endpoint = (await readJsonBody(request)).endpoint;
  if (typeof endpoint !== "string") {
    return apiFail("알림 정보를 확인하지 못했어요.");
  }

  await deletePushSubscription(member.id, endpoint);

  return apiSuccess(null, "알림을 껐어요.");
}
