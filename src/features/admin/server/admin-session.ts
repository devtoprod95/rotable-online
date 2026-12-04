import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SUPER_ROLE, type AdminPageKey } from "@/features/admin/domain/admin-pages";
import { ADMIN_COOKIE } from "@/features/admin/server/admin-cookie";
import {
  deleteAdminSession,
  findAdminBySessionHash,
  findAdminByUsername,
  insertAdminSession,
  recordAdminLoginFailure,
  recordAdminLoginSuccess,
} from "@/features/admin/server/repository";
import { burnPasswordCheck, verifyPassword } from "@/features/auth/server/password";

/**
 * 관리자 인증·권한.
 * - 로그인: DB 의 관리자 계정(admin_accounts). 최초 최고관리자는 마이그레이션 008 이 넣는다.
 * - 세션: 무작위 토큰을 httpOnly 쿠키로 주고, DB(admin_sessions)에는 해시만 저장한다. (서명 키가 없어 위조할 수 없다)
 * - 권한: 역할이 허용한 항목(admin_role_pages)의 합집합. 최고관리자는 모든 항목.
 */

const SESSION_HOURS = 12;
const FAIL_LIMIT    = 5;
const LOCK_MINUTES  = 10;

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

export interface CurrentAdmin {
  adminId:  number;
  username: string;
  name:     string;
  isSuper:  boolean;
  pages:    ReadonlySet<string>;
}

export type AdminLoginResult = { ok: true } | { ok: false; message: string; status: number };

const LOGIN_FAILED = "아이디 또는 비밀번호를 다시 확인해 주세요.";
const LOCKED       = `로그인 시도가 많아 잠시 막아 두었어요. ${LOCK_MINUTES}분 뒤에 다시 시도해 주세요.`;

async function openSession(adminId: number): Promise<void> {
  const token     = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);

  await insertAdminSession(adminId, hashToken(token), expiresAt);

  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax",
    path:     "/",
    expires:  expiresAt,
  });
}

export async function loginAdmin(username: string, password: string): Promise<AdminLoginResult> {
  const account = await findAdminByUsername(username);
  if (account === null) {
    await burnPasswordCheck(password);

    return { ok: false, message: LOGIN_FAILED, status: 401 };
  }

  if (account.lockedUntil !== null && account.lockedUntil.getTime() > Date.now()) {
    return { ok: false, message: LOCKED, status: 429 };
  }

  if (!(await verifyPassword(password, account.passwordHash))) {
    await recordAdminLoginFailure(account.id);

    return { ok: false, message: LOGIN_FAILED, status: 401 };
  }

  if (!account.isActive) {
    return { ok: false, message: "정지된 관리자 계정이에요. 최고관리자에게 문의해 주세요.", status: 403 };
  }

  await recordAdminLoginSuccess(account.id);
  await openSession(account.id);

  return { ok: true };
}

/** 현재 로그인한 관리자. 없거나 만료·정지면 null. 관리자 화면·API 는 모두 이 함수로 판단한다. */
export const getCurrentAdmin = cache(async (): Promise<CurrentAdmin | null> => {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  const info  = token ? await findAdminBySessionHash(hashToken(token)) : null;
  if (info === null) {
    return null;
  }

  return {
    adminId:  info.adminId,
    username: info.username,
    name:     info.name,
    isSuper:  info.roles.includes(SUPER_ROLE),
    pages:    new Set(info.pages),
  };
});

/** 이 관리자가 권한 항목을 쓸 수 있는가. 판정 규칙은 여기 한 곳에만 둔다. */
export const canAccess = (admin: CurrentAdmin, page: AdminPageKey): boolean => admin.isSuper || admin.pages.has(page);

/** 서버 컴포넌트에서 데이터를 읽기 전에 부른다. 로그인 전이면 로그인으로, 권한이 없으면 403 화면으로 보낸다. */
export async function requireAdminPage(page: AdminPageKey | "super" | null): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (admin === null) {
    redirect("/admin/login");
  }

  if (page === "super" ? !admin.isSuper : page !== null && !canAccess(admin, page)) {
    redirect("/admin/forbidden");
  }

  return admin;
}

export async function logoutAdmin(): Promise<void> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE)?.value;

  if (token) {
    await deleteAdminSession(hashToken(token));
  }

  store.delete(ADMIN_COOKIE);
}

