import "server-only";
import { prisma } from "@/shared/server/prisma";
import { PUSH_KEEP_DAYS, type PushNotificationItem } from "@/features/push/domain/push-inbox";

/** 웹 푸시 구독(member_push_subscriptions). 테이블은 여기서만 다룬다. */
export interface PushSubscriptionRow {
  endpoint: string;
  p256dh:   string;
  auth:     string;
}

/** 구독을 저장한다. 같은 기기(endpoint)가 이미 있으면 이 회원의 것으로 바꾼다(기기에서 다른 계정으로 로그인한 경우). */
export async function savePushSubscription(memberId: number, sub: PushSubscriptionRow, userAgent: string): Promise<void> {
  const data = { memberId: BigInt(memberId), p256dh: sub.p256dh, auth: sub.auth, userAgent: userAgent.slice(0, 300) };

  await prisma.memberPushSubscription.upsert({
    where:  { endpoint: sub.endpoint },
    create: { ...data, endpoint: sub.endpoint },
    update: data,
  });
}

/** 이 회원의 이 기기 구독을 지운다(알림 끄기). */
export async function deletePushSubscription(memberId: number, endpoint: string): Promise<void> {
  await prisma.memberPushSubscription.deleteMany({ where: { memberId: BigInt(memberId), endpoint } });
}

/** 만료된 구독(푸시 서버가 404·410)을 지운다. */
export async function deleteExpiredPushSubscription(endpoint: string): Promise<void> {
  await prisma.memberPushSubscription.deleteMany({ where: { endpoint } });
}

/** 알림을 켠 기기 수(관리자 회원 상세). */
export async function countPushSubscriptions(memberId: number): Promise<number> {
  return prisma.memberPushSubscription.count({ where: { memberId: BigInt(memberId) } });
}

export async function listPushSubscriptions(memberId: number): Promise<PushSubscriptionRow[]> {
  return prisma.memberPushSubscription.findMany({ where: { memberId: BigInt(memberId) }, select: { endpoint: true, p256dh: true, auth: true } });
}

/* ───── 푸시 알림 기록(member_push_notifications). 앱 뱃지 숫자의 원본은 이 기록의 안 읽은 수다. ───── */

/** 보낸 알림을 기록한다. 만든 기록의 id 를 돌려준다(알림을 누르면 그 알림을 읽음 처리하는 데 쓴다). */
export async function recordMemberPush(memberId: number, kind: string, message: { title: string; body: string; url: string }): Promise<number> {
  const row = await prisma.memberPushNotification.create({
    data:   { memberId: BigInt(memberId), kind, title: message.title.slice(0, 100), body: message.body.slice(0, 300), url: message.url.slice(0, 300) },
    select: { id: true },
  });

  return Number(row.id);
}

/** 안 읽은 알림 수 = 앱 아이콘 숫자 뱃지. */
export async function countUnreadMemberPush(memberId: number): Promise<number> {
  return prisma.memberPushNotification.count({ where: { memberId: BigInt(memberId), readAt: null } });
}

/** 최근 알림(최신순). */
export async function listMemberPush(memberId: number, limit: number): Promise<PushNotificationItem[]> {
  const rows = await prisma.memberPushNotification.findMany({ where: { memberId: BigInt(memberId) }, orderBy: { id: "desc" }, take: limit });

  return rows.map((r) => ({ id: Number(r.id), kind: r.kind, title: r.title, body: r.body, url: r.url, createdAt: r.createdAt, read: r.readAt !== null }));
}

/** 알림 하나를 읽음 처리한다(이미 읽었으면 그대로). 남은 안 읽은 수를 돌려준다. */
export async function markMemberPushRead(memberId: number, id: number): Promise<number> {
  await prisma.memberPushNotification.updateMany({ where: { id: BigInt(id), memberId: BigInt(memberId), readAt: null }, data: { readAt: new Date() } });

  return countUnreadMemberPush(memberId);
}

/** 모두 읽음 처리한다. 안 읽은 수(0)를 돌려준다. */
export async function markAllMemberPushRead(memberId: number): Promise<number> {
  await prisma.memberPushNotification.updateMany({ where: { memberId: BigInt(memberId), readAt: null }, data: { readAt: new Date() } });

  return 0;
}

/** 보관 기간이 지난 회원·관리자 알림 기록을 모두 지운다(예약 작업 purge-push-notifications). 지운 건수를 돌려준다. */
export async function purgeOldPushNotifications(): Promise<{ members: number; admins: number }> {
  const before = new Date(Date.now() - PUSH_KEEP_DAYS * 86_400_000);
  const [members, admins] = await Promise.all([
    prisma.memberPushNotification.deleteMany({ where: { createdAt: { lt: before } } }),
    prisma.adminPushNotification.deleteMany({ where: { createdAt: { lt: before } } }),
  ]);

  return { members: members.count, admins: admins.count };
}
