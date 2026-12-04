import "server-only";
import { after } from "next/server";
import webpush from "web-push";
import { PUSH_MESSAGE, type PushKind, type PushMessage } from "@/features/push/domain/push";
import { countNewMatches } from "@/features/introduction/server/repository";
import { deleteExpiredPushSubscription, listPushSubscriptions } from "@/features/push/server/push-repository";
import { deleteExpiredAdminPushSubscription, listActiveAdminPushSubscriptions } from "@/features/push/server/admin-push-repository";
import { ADMIN_PUSH_MESSAGE, type AdminPushKind } from "@/features/push/domain/admin-push";

/**
 * 웹 푸시 보내기. VAPID 키(.env 의 VAPID_PUBLIC_KEY · VAPID_PRIVATE_KEY · VAPID_SUBJECT)가 없으면 아무것도 보내지 않는다.
 * 실패해도 호출한 기능(소개·결제 확인 등)은 그대로 성공해야 하므로 오류를 밖으로 던지지 않는다.
 */
let configured: boolean | null = null;

function ensureConfigured(): boolean {
  if (configured !== null) {
    return configured;
  }

  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
  configured = Boolean(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY && VAPID_SUBJECT);
  if (configured) {
    webpush.setVapidDetails(VAPID_SUBJECT as string, VAPID_PUBLIC_KEY as string, VAPID_PRIVATE_KEY as string);
  }

  return configured;
}

/** 브라우저가 구독할 때 쓰는 공개 키. 설정되지 않았으면 빈 문자열. */
export function getVapidPublicKey(): string {
  return ensureConfigured() ? (process.env.VAPID_PUBLIC_KEY as string) : "";
}

/** 요청 처리 중(Route Handler)에 부른다: 응답을 먼저 돌려주고 그 뒤에 보낸다. 예약 작업처럼 요청 밖에서는 sendPushToMember 를 직접 부른다. */
export function pushAfterResponse(memberId: number, kind: PushKind): void {
  after(async () => {
    await sendPushToMember(memberId, kind);
  });
}

export interface PushResult {
  configured: boolean; // 서버에 VAPID 키가 있는가
  devices:    number;  // 알림을 켠 기기 수
  sent:       number;  // 푸시 서버가 받은 수
  expired:    number;  // 만료돼 구독을 지운 수
  failed:     number;  // 그 밖의 오류
}

/** 회원의 모든 기기로 알림을 보낸다. 만료된 기기는 구독을 지운다. 결과는 관리자 테스트 알림에서 보여 준다. override: 문구·이동 주소를 바꿀 때(테스트 알림). */
export async function sendPushToMember(memberId: number, kind: PushKind, override?: Partial<PushMessage>): Promise<PushResult> {
  const result: PushResult = { configured: ensureConfigured(), devices: 0, sent: 0, expired: 0, failed: 0 };
  if (!result.configured) {
    return result;
  }

  try {
    const subs    = await listPushSubscriptions(memberId);
    // badge: 앱 아이콘 숫자 배지. 하단 매칭 탭의 새 알림 수와 같은 값(countNewMatches)을 보낼 때 함께 계산해 싣는다.
    // 테스트 알림도 같은 값이다(새 알림이 0이면 배지가 없다).
    const unread  = subs.length > 0 ? await countNewMatches(memberId) : 0;
    const payload = JSON.stringify({ ...PUSH_MESSAGE[kind], tag: kind, badge: unread, ...override });
    result.devices = subs.length;

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 86_400 });
          result.sent += 1;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await deleteExpiredPushSubscription(sub.endpoint);
            result.expired += 1;
          } else {
            result.failed += 1;
            console.error("[push] 알림을 보내지 못했어요", status, error);
          }
        }
      }),
    );
  } catch (error) {
    console.error("[push] 알림을 보내지 못했어요", error);
  }

  return result;
}

/**
 * 관리자 앱 알림: 알림을 켠 모든 운영진 기기로 보낸다(admin_push_subscriptions). 만료된 기기는 구독을 지운다. 보낸 기기 수를 돌려준다.
 * body 를 주면 기본 문구 대신 쓴다(예: "회원 3명이 정지되었어요"). 요청 처리 중이면 adminPushAfterResponse 를 쓴다.
 */
export async function sendPushToAdmins(kind: AdminPushKind, body?: string): Promise<number> {
  if (!ensureConfigured()) {
    return 0;
  }

  let sent = 0;
  try {
    const subs    = await listActiveAdminPushSubscriptions();
    const payload = JSON.stringify({ ...ADMIN_PUSH_MESSAGE[kind], ...(body ? { body } : {}), tag: `admin-${kind}` });

    await Promise.all(subs.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { TTL: 86_400 });
        sent += 1;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await deleteExpiredAdminPushSubscription(sub.endpoint);
        } else {
          console.error("[push] 관리자 알림을 보내지 못했어요", status, error);
        }
      }
    }));
  } catch (error) {
    console.error("[push] 관리자 알림을 보내지 못했어요", error);
  }

  return sent;
}

/** 요청 처리 중(Route Handler)에 부른다: 응답을 먼저 돌려주고 그 뒤에 관리자에게 보낸다. */
export function adminPushAfterResponse(kind: AdminPushKind, body?: string): void {
  after(async () => {
    await sendPushToAdmins(kind, body);
  });
}
