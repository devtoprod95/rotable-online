import "server-only";
import { connection } from "next/server";
import type { Gender, MemberStatus } from "@/features/member/domain/member-options";
import { prisma } from "@/shared/server/prisma";

/** 계정·로그인·세션·비밀번호. */

export interface AccountRow {
  id:               number;
  phone:            string;
  passwordHash:     string;
  status:           MemberStatus;
  failedLoginCount: number;
  lockedUntil:      Date | null;
  suspendReason:    string; // 정지 사유. 빈 문자열=정지된 적 없음(로그인 안내에 보여 준다)
  suspendedAt:      Date | null; // 정지한 시각. NULL=정지된 적 없음
}

export interface SessionMember {
  id:           number;
  phone:        string;       // 사진 저장 경로(년도/월/휴대폰번호_…)에 쓴다
  name:         string;
  gender:       Gender;
  status:       MemberStatus;
  autoSuspendExempt: boolean;
  matchScore:        number;
  facePhotoId:  number | null; // 헤더 아바타용. 얼굴 사진 중 첫 번째
  rejectReason: string;        // 승인 거절 사유(status 가 rejected 일 때만 의미). 회원 홈에 보여 준다.
  reapplied:    boolean;       // 승인 거절 뒤 재승인을 요청해 다시 심사 대기 중인가
}

export const LOGIN_FAIL_LIMIT = 5;
export const LOGIN_LOCK_MINUTES = 10;

export async function findAccountByPhone(phone: string): Promise<AccountRow | null> {
  const row = await prisma.memberAccount.findUnique({ where: { phone } });

  return row
    ? {
        id:               Number(row.id),
        phone:            row.phone,
        passwordHash:     row.passwordHash,
        status:           row.status as MemberStatus,
        failedLoginCount: row.failedLoginCount,
        lockedUntil:      row.lockedUntil,
        suspendReason:    row.suspendReason,
        suspendedAt:      row.suspendedAt,
      }
    : null;
}

/** 로그인 실패를 1회 기록한다. 연속 실패가 한도에 닿으면 잠금 시각을 건다. */
export async function recordLoginFailure(id: number): Promise<void> {
  const { failedLoginCount } = await prisma.memberAccount.update({
    where:  { id },
    data:   { failedLoginCount: { increment: 1 } },
    select: { failedLoginCount: true },
  });

  if (failedLoginCount >= LOGIN_FAIL_LIMIT) {
    await prisma.memberAccount.update({
      where: { id },
      data:  { lockedUntil: new Date(Date.now() + LOGIN_LOCK_MINUTES * 60 * 1000) },
    });
  }
}

export async function recordLoginSuccess(id: number): Promise<void> {
  await prisma.memberAccount.update({
    where: { id },
    data:  { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date(), lastActiveAt: new Date() },
  });
}

const ACTIVITY_INTERVAL_MS = 60 * 1000;

/** 최근 활동 시각을 지금으로 바꾼다. 마지막 기록이 1분 안이면 쓰지 않는다(화면·API 마다 쓰기가 생기지 않게). */
export async function touchMemberActivity(id: number): Promise<void> {
  const now = new Date();

  await prisma.memberAccount.updateMany({
    where: { id, lastActiveAt: { lt: new Date(now.getTime() - ACTIVITY_INTERVAL_MS) } },
    data:  { lastActiveAt: now },
  });
}

export async function insertSession(memberId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await prisma.memberSession.create({ data: { memberId, tokenHash, expiresAt } });
}

export async function findMemberBySessionHash(tokenHash: string): Promise<SessionMember | null> {
  // 화면을 그리는 중에 호출된다. new Date() 는 매 요청마다 달라지는 값이라, 요청이 들어온 뒤에 계산하도록 먼저 연결을 기다린다(Cache Components).
  await connection();

  const session = await prisma.memberSession.findFirst({
    where:   {
      tokenHash,
      expiresAt: { gt: new Date() },
      member:    { status: { not: "suspended" }, profile: { isNot: null } },
    },
    include: {
      member: {
        include: {
          profile: true,
          photos:  { where: { kind: "face" }, orderBy: { sortOrder: "asc" }, take: 1 },
        },
      },
    },
  });
  const member = session?.member;

  return member?.profile
    ? {
        id:           Number(member.id),
        phone:        member.phone,
        name:         member.profile.name,
        gender:       member.profile.gender as Gender,
        autoSuspendExempt: member.autoSuspendExempt,
        matchScore:        member.matchScore,
        status:       member.status as MemberStatus,
        facePhotoId:  member.photos[0] ? Number(member.photos[0].id) : null,
        rejectReason: member.rejectReason,
        reapplied:    member.reappliedAt !== null,
      }
    : null;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await prisma.memberSession.deleteMany({ where: { tokenHash } });
}

export async function findPasswordHash(memberId: number): Promise<string | null> {
  const row = await prisma.memberAccount.findUnique({ where: { id: memberId }, select: { passwordHash: true } });

  return row?.passwordHash ?? null;
}

export async function updatePasswordHash(memberId: number, passwordHash: string): Promise<void> {
  await prisma.$transaction([
    prisma.memberAccount.update({ where: { id: memberId }, data: { passwordHash } }),
    prisma.memberSession.deleteMany({ where: { memberId } }),
  ]);
}

export async function renewMemberSession(tokenHash: string, now: Date, cutoff: Date, expiresAt: Date): Promise<boolean> {
  const { count } = await prisma.memberSession.updateMany({
    where: {
      tokenHash,
      expiresAt: { gt: now, lte: cutoff },
      member:    { status: { notIn: ["suspended", "withdrawn"] }, profile: { isNot: null } },
    },
    data:  { expiresAt },
  });

  return count > 0;
}
