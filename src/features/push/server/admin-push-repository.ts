import "server-only";
import { prisma } from "@/shared/server/prisma";
import type { PushSubscriptionRow } from "@/features/push/server/push-repository";
import type { PushNotificationItem } from "@/features/push/domain/push-inbox";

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

/** 알림을 받을 기기: 사용 중(is_active)인 관리자의 모든 구독. adminId 는 기기마다 그 관리자의 안 읽은 수(뱃지)를 싣는 데 쓴다. */
export async function listActiveAdminPushSubscriptions(): Promise<(PushSubscriptionRow & { adminId: number })[]> {
  const rows = await prisma.adminPushSubscription.findMany({ where: { admin: { isActive: true } }, select: { adminId: true, endpoint: true, p256dh: true, auth: true } });

  return rows.map((r) => ({ ...r, adminId: Number(r.adminId) }));
}

/* ───── 푸시 알림 기록(admin_push_notifications). 사용 중인 관리자마다 한 줄씩 남겨 읽음이 사람마다 따로 된다. ───── */

/** 보낸 알림을 사용 중인 모든 관리자의 기록으로 남긴다. 관리자별 { 관리자 id → 만든 기록 id } 를 돌려준다. */
export async function recordAdminPush(kind: string, message: { title: string; body: string; url: string }): Promise<Map<number, number>> {
  const admins = await prisma.adminAccount.findMany({ where: { isActive: true }, select: { id: true } });
  const ids    = new Map<number, number>();

  await Promise.all(admins.map(async (admin) => {
    const row = await prisma.adminPushNotification.create({
      data:   { adminId: admin.id, kind, title: message.title.slice(0, 100), body: message.body.slice(0, 300), url: message.url.slice(0, 300) },
      select: { id: true },
    });
    ids.set(Number(admin.id), Number(row.id));
  }));

  return ids;
}

/** 이 관리자의 안 읽은 알림 수 = 앱 아이콘 숫자 뱃지. */
export async function countUnreadAdminPush(adminId: number): Promise<number> {
  return prisma.adminPushNotification.count({ where: { adminId: BigInt(adminId), readAt: null } });
}

/** 관리자별 안 읽은 알림 수(알림을 받는 기기마다 뱃지 숫자를 싣는 데 쓴다). 없으면 0. */
export async function countUnreadAdminPushByAdmin(): Promise<Map<number, number>> {
  const rows = await prisma.adminPushNotification.groupBy({ by: ["adminId"], where: { readAt: null }, _count: { _all: true } });

  return new Map(rows.map((r) => [Number(r.adminId), r._count._all]));
}

/** 이 관리자의 최근 알림(최신순). */
export async function listAdminPush(adminId: number, limit: number): Promise<PushNotificationItem[]> {
  const rows = await prisma.adminPushNotification.findMany({ where: { adminId: BigInt(adminId) }, orderBy: { id: "desc" }, take: limit });

  return rows.map((r) => ({ id: Number(r.id), kind: r.kind, title: r.title, body: r.body, url: r.url, createdAt: r.createdAt, read: r.readAt !== null }));
}

/** 알림 하나를 읽음 처리한다. 남은 안 읽은 수를 돌려준다. */
export async function markAdminPushRead(adminId: number, id: number): Promise<number> {
  await prisma.adminPushNotification.updateMany({ where: { id: BigInt(id), adminId: BigInt(adminId), readAt: null }, data: { readAt: new Date() } });

  return countUnreadAdminPush(adminId);
}

/** 이 관리자의 알림을 모두 읽음 처리한다. 안 읽은 수(0)를 돌려준다. */
export async function markAllAdminPushRead(adminId: number): Promise<number> {
  await prisma.adminPushNotification.updateMany({ where: { adminId: BigInt(adminId), readAt: null }, data: { readAt: new Date() } });

  return 0;
}
