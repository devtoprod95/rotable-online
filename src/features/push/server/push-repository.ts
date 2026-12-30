import "server-only";
import { prisma } from "@/shared/server/prisma";
import { ADMIN_MESSAGE_KEEP_DAYS, PUSH_KEEP_DAYS, type PushNotificationItem } from "@/features/push/domain/push-inbox";
import { PUSH_KIND, PUSH_MESSAGE } from "@/features/push/domain/push";
import { MEMBER_STATUS, type Gender, type PhotoKind } from "@/features/member/domain/member-options";
import { searchTermWhere, splitSearchTerms } from "@/features/member/server/member-search";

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

/** 보낸 알림을 기록한다. 만든 기록의 id 를 돌려준다(알림을 누르면 그 알림을 읽음 처리하는 데 쓴다). senderAdminId = 운영진이 직접 보낸 경우 그 관리자(없으면 시스템 발송). */
export async function recordMemberPush(memberId: number, kind: string, message: { title: string; body: string; url: string }, senderAdminId?: number): Promise<number> {
  const row = await prisma.memberPushNotification.create({
    data:   { memberId: BigInt(memberId), kind, title: message.title.slice(0, 100), body: message.body.slice(0, 300), url: message.url.slice(0, 300), senderAdminId: senderAdminId === undefined ? null : BigInt(senderAdminId) },
    select: { id: true },
  });

  return Number(row.id);
}

/** 안 읽은 알림 수 = 앱 아이콘 숫자 뱃지. */
export async function countUnreadMemberPush(memberId: number): Promise<number> {
  return prisma.memberPushNotification.count({ where: { memberId: BigInt(memberId), readAt: null } });
}

/** 예전에 저장한 알림도 회원에게는 일반 패스와 같은 내용과 종류로 보낸다. */
function memberNotice(row: PushNotificationItem): PushNotificationItem {
  return row.kind === "no_reply_back" ? { ...row, kind: PUSH_KIND.PASS, ...PUSH_MESSAGE[PUSH_KIND.PASS] } : row;
}

/** 최근 알림(최신순). 서비스 알림과 운영진 알림(30일 보관)을 각각 limit 개씩 읽어 합친다. 화면의 탭이 kind 로 나눈다. */
export async function listMemberPush(memberId: number, limit: number): Promise<PushNotificationItem[]> {
  const where = { memberId: BigInt(memberId) };
  const [service, admin] = await Promise.all([
    prisma.memberPushNotification.findMany({ where: { ...where, kind: { not: PUSH_KIND.ADMIN_MESSAGE } }, orderBy: { id: "desc" }, take: limit }),
    prisma.memberPushNotification.findMany({ where: { ...where, kind: PUSH_KIND.ADMIN_MESSAGE }, orderBy: { id: "desc" }, take: limit }),
  ]);
  const rows = [...service, ...admin].sort((a, b) => Number(b.id - a.id));

  return rows.map((r) => memberNotice({ id: Number(r.id), kind: r.kind, title: r.title, body: r.body, url: r.url, createdAt: r.createdAt, read: r.readAt !== null }));
}

/** 가장 최근에 받은 알림 하나(없으면 null). 알림 카드(PushToast)가 새 알림 신호를 받았을 때 읽는다. */
export async function findLatestMemberPush(memberId: number): Promise<PushNotificationItem | null> {
  const r = await prisma.memberPushNotification.findFirst({ where: { memberId: BigInt(memberId) }, orderBy: { id: "desc" } });

  return r === null ? null : memberNotice({ id: Number(r.id), kind: r.kind, title: r.title, body: r.body, url: r.url, createdAt: r.createdAt, read: r.readAt !== null });
}

/** 알림 하나를 읽음 처리한다(이미 읽었으면 그대로). 남은 안 읽은 수를 돌려준다. */
export async function markMemberPushRead(memberId: number, id: number): Promise<number> {
  await prisma.memberPushNotification.updateMany({ where: { id: BigInt(id), memberId: BigInt(memberId), readAt: null }, data: { readAt: new Date() } });

  return countUnreadMemberPush(memberId);
}

/** 탭 하나(서비스 알림 / 운영진 알림)의 안 읽은 알림을 모두 읽음 처리한다. 탭에 들어오면 자동으로 부른다. 남은 안 읽은 수를 돌려준다. */
export async function markMemberPushTabRead(memberId: number, tab: "service" | "admin"): Promise<number> {
  const kind = tab === "admin" ? PUSH_KIND.ADMIN_MESSAGE : { not: PUSH_KIND.ADMIN_MESSAGE };
  await prisma.memberPushNotification.updateMany({ where: { memberId: BigInt(memberId), readAt: null, kind }, data: { readAt: new Date() } });

  return countUnreadMemberPush(memberId);
}

/** 모두 읽음 처리한다. 안 읽은 수(0)를 돌려준다. */
export async function markAllMemberPushRead(memberId: number): Promise<number> {
  await prisma.memberPushNotification.updateMany({ where: { memberId: BigInt(memberId), readAt: null }, data: { readAt: new Date() } });

  return 0;
}

/** 보관 기간이 지난 회원·관리자 알림 기록을 지운다(예약 작업 purge-push-notifications). 회원 알림 중 운영진이 직접 보낸 것(admin_message)은 ADMIN_MESSAGE_KEEP_DAYS(30일), 나머지는 PUSH_KEEP_DAYS(7일). 지운 건수를 돌려준다. */
export async function purgeOldPushNotifications(): Promise<{ members: number; admins: number }> {
  const before      = new Date(Date.now() - PUSH_KEEP_DAYS * 86_400_000);
  const beforeAdmin = new Date(Date.now() - ADMIN_MESSAGE_KEEP_DAYS * 86_400_000);
  const [members, memberAdminMessages, admins] = await Promise.all([
    prisma.memberPushNotification.deleteMany({ where: { createdAt: { lt: before }, kind: { not: PUSH_KIND.ADMIN_MESSAGE } } }),
    prisma.memberPushNotification.deleteMany({ where: { createdAt: { lt: beforeAdmin }, kind: PUSH_KIND.ADMIN_MESSAGE } }),
    prisma.adminPushNotification.deleteMany({ where: { createdAt: { lt: before } } }),
  ]);

  return { members: members.count + memberAdminMessages.count, admins: admins.count };
}


/* ───── 운영진이 직접 보낸 알림(kind = admin_message). 읽음 여부의 원본은 위 기록의 read_at 하나다. ───── */

export interface AdminMessageRow {
  id:         number;
  memberId:   number;
  memberName: string; // 탈퇴해 프로필이 없으면 "탈퇴 회원"
  gender:     Gender | null; // 탈퇴해 프로필이 없으면 null
  phone:      string;
  photos:     { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서(목록 썸네일)
  title:      string;
  body:       string;
  sentAt:     Date;
  readAt:     Date | null;
  senderName: string; // 보낸 관리자 계정이 삭제됐으면 "삭제된 관리자"
}

/** 운영진이 보낸 알림 내역(최신순). read: 안 읽음/읽음만 거를 수 있다. */
export async function listAdminMessages(query: { read: "all" | "unread" | "read"; page: number; size: number }): Promise<{ items: AdminMessageRow[]; total: number; page: number; unread: number }> {
  const base  = { kind: PUSH_KIND.ADMIN_MESSAGE };
  const where = query.read === "unread" ? { ...base, readAt: null } : query.read === "read" ? { ...base, readAt: { not: null } } : base;

  const [total, unread] = await Promise.all([prisma.memberPushNotification.count({ where }), prisma.memberPushNotification.count({ where: { ...base, readAt: null } })]);
  const last = Math.max(1, Math.ceil(total / query.size));
  const page = Math.min(Math.max(1, query.page), last);

  const rows = await prisma.memberPushNotification.findMany({
    where,
    orderBy: { id: "desc" },
    skip:    (page - 1) * query.size,
    take:    query.size,
    include: {
      member:      { select: { phone: true, profile: { select: { name: true, gender: true } }, photos: { where: { kind: { in: ["face", "style"] } }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }], select: { id: true, kind: true } } } },
      senderAdmin: { select: { name: true } },
    },
  });

  return {
    items: rows.map((r) => ({
      id:         Number(r.id),
      memberId:   Number(r.memberId),
      memberName: r.member.profile?.name ?? "탈퇴 회원",
      gender:     (r.member.profile?.gender ?? null) as Gender | null,
      phone:      r.member.phone,
      photos:     r.member.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
      title:      r.title,
      body:       r.body,
      sentAt:     r.createdAt,
      readAt:     r.readAt,
      senderName: r.senderAdmin?.name ?? "삭제된 관리자",
    })),
    total,
    page,
    unread,
  };
}

export interface PushRecipient {
  id:     number;
  name:   string;
  phone4: string; // 휴대폰 뒤 4자리(같은 이름 구분용)
  devices: number; // 알림을 켠 기기 수(member_push_subscriptions). 0 이면 푸시는 안 가고 알림 목록에만 남는다
}

/** 알림을 받을 수 있는 회원(프로필이 있고 탈퇴하지 않음)을 이름·번호·#회원번호로 찾는다. 최대 10명. */
export async function searchPushRecipients(q: string): Promise<PushRecipient[]> {
  const terms = splitSearchTerms(q);
  if (terms.length === 0) {
    return [];
  }

  const rows = await prisma.memberAccount.findMany({
    where:   { AND: [{ profile: { isNot: null } }, { status: { not: MEMBER_STATUS.WITHDRAWN } }, { OR: terms.map(searchTermWhere) }] },
    orderBy: { id: "desc" },
    take:    10,
    select:  { id: true, phone: true, profile: { select: { name: true } }, _count: { select: { pushSubs: true } } },
  });

  return rows.map((r) => ({ id: Number(r.id), name: r.profile?.name ?? "", phone4: r.phone.slice(-4), devices: r._count.pushSubs }));
}

/** 받는 사람 id 중 실제로 알림을 받을 수 있는 회원(프로필이 있고 탈퇴하지 않음)만 남긴다. */
export async function filterPushRecipientIds(ids: number[]): Promise<number[]> {
  const rows = await prisma.memberAccount.findMany({
    where:  { id: { in: ids.map((id) => BigInt(id)) }, profile: { isNot: null }, status: { not: MEMBER_STATUS.WITHDRAWN } },
    select: { id: true },
  });

  return rows.map((r) => Number(r.id));
}

/** 회원 번호로 받는 사람 표시 정보를 읽는다(보내기 화면 ?to=, 회원 목록 일괄 보내기). 탈퇴·없는 회원은 빠진다. */
export async function listPushRecipientsByIds(ids: number[]): Promise<PushRecipient[]> {
  const rows = await prisma.memberAccount.findMany({
    where:   { id: { in: ids.map((id) => BigInt(id)) }, profile: { isNot: null }, status: { not: MEMBER_STATUS.WITHDRAWN } },
    orderBy: { id: "desc" },
    select:  { id: true, phone: true, profile: { select: { name: true } }, _count: { select: { pushSubs: true } } },
  });

  return rows.map((r) => ({ id: Number(r.id), name: r.profile?.name ?? "", phone4: r.phone.slice(-4), devices: r._count.pushSubs }));
}
