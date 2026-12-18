import "server-only";
import { connection } from "next/server";
import { prisma } from "@/shared/server/prisma";
import { ADMIN_LOGIN_FAIL_LIMIT, ADMIN_LOGIN_LOCK_MINUTES, type AdminAccountRow, type AdminSessionInfo } from "./types";

/** 관리자 로그인·세션. */

// ───────────────────────── 로그인·세션 ─────────────────────────

export async function findAdminByUsername(username: string): Promise<AdminAccountRow | null> {
  const row = await prisma.adminAccount.findUnique({ where: { username } });

  return row
    ? {
        id:           Number(row.id),
        username:     row.username,
        name:         row.name,
        passwordHash: row.passwordHash,
        isActive:     row.isActive,
        lockedUntil:  row.lockedUntil,
      }
    : null;
}

export async function recordAdminLoginFailure(id: number): Promise<void> {
  const { failedLoginCount } = await prisma.adminAccount.update({
    where:  { id },
    data:   { failedLoginCount: { increment: 1 } },
    select: { failedLoginCount: true },
  });

  if (failedLoginCount >= ADMIN_LOGIN_FAIL_LIMIT) {
    await prisma.adminAccount.update({
      where: { id },
      data:  { lockedUntil: new Date(Date.now() + ADMIN_LOGIN_LOCK_MINUTES * 60 * 1000) },
    });
  }
}

export async function recordAdminLoginSuccess(id: number): Promise<void> {
  await prisma.adminAccount.update({
    where: { id },
    data:  { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
}

export async function insertAdminSession(adminId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await prisma.adminSession.create({ data: { adminId, tokenHash, expiresAt } });
}

export async function deleteAdminSession(tokenHash: string): Promise<void> {
  await prisma.adminSession.deleteMany({ where: { tokenHash } });
}

/** 세션 토큰으로 관리자와 허용 항목을 찾는다. 만료됐거나 정지된 계정이면 null. */
export async function findAdminBySessionHash(tokenHash: string): Promise<AdminSessionInfo | null> {
  // 화면을 그리는 중에 호출된다. new Date() 는 매 요청마다 달라지는 값이라, 요청이 들어온 뒤에 계산하도록 먼저 연결을 기다린다(Cache Components).
  await connection();

  const session = await prisma.adminSession.findFirst({
    where:   { tokenHash, expiresAt: { gt: new Date() } },
    include: { admin: { include: { roles: { include: { role: { include: { pages: true } } } } } } },
  });
  if (session === null) {
    return null;
  }

  const admin = session.admin;
  if (!admin.isActive) {
    return null;
  }

  return {
    adminId:  Number(admin.id),
    username: admin.username,
    name:     admin.name,
    roles:    admin.roles.map((ar) => ar.role.name),
    pages:    [...new Set(admin.roles.flatMap((ar) => ar.role.pages.map((p) => p.pageKey)))],
  };
}

/** 정지·삭제·비밀번호 변경으로 끊어야 할 때 그 관리자의 세션을 모두 지운다. */
export async function deleteAdminSessions(adminId: number): Promise<void> {
  await prisma.adminSession.deleteMany({ where: { adminId } });
}

export async function renewAdminSession(tokenHash: string, now: Date, cutoff: Date, expiresAt: Date): Promise<boolean> {
  const { count } = await prisma.adminSession.updateMany({
    where: {
      tokenHash,
      expiresAt: { gt: now, lte: cutoff },
      admin:     { isActive: true },
    },
    data:  { expiresAt },
  });

  return count > 0;
}
