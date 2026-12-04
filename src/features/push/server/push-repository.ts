import "server-only";
import { prisma } from "@/shared/server/prisma";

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
