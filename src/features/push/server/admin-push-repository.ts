import "server-only";
import { prisma } from "@/shared/server/prisma";
import type { PushSubscriptionRow } from "@/features/push/server/push-repository";

/** 관리자 앱 웹 푸시 구독(admin_push_subscriptions). 테이블은 여기서만 다룬다. */

/** 구독을 저장한다. 같은 기기(endpoint)가 이미 있으면 이 관리자의 것으로 바꾼다. */
export async function saveAdminPushSubscription(adminId: number, sub: PushSubscriptionRow, userAgent: string): Promise<void> {
  const data = { adminId: BigInt(adminId), p256dh: sub.p256dh, auth: sub.auth, userAgent: userAgent.slice(0, 300) };

  await prisma.adminPushSubscription.upsert({ where: { endpoint: sub.endpoint }, create: { ...data, endpoint: sub.endpoint }, update: data });
}

export async function deleteAdminPushSubscription(adminId: number, endpoint: string): Promise<void> {
  await prisma.adminPushSubscription.deleteMany({ where: { adminId: BigInt(adminId), endpoint } });
}

export async function deleteExpiredAdminPushSubscription(endpoint: string): Promise<void> {
  await prisma.adminPushSubscription.deleteMany({ where: { endpoint } });
}

/** 알림을 받을 기기: 사용 중(is_active)인 관리자의 모든 구독. */
export async function listActiveAdminPushSubscriptions(): Promise<PushSubscriptionRow[]> {
  return prisma.adminPushSubscription.findMany({ where: { admin: { isActive: true } }, select: { endpoint: true, p256dh: true, auth: true } });
}
