import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { IMPERSONATION_COOKIE, SESSION_COOKIE } from "@/lib/session-cookie";
import {
  deleteSession,
  findMemberBySessionHash,
  insertSession,
  type SessionMember,
} from "@/server/repositories/member";

const SESSION_DAYS       = 30;
const IMPERSONATE_HOURS = 4; // 관리자 대행 로그인 세션은 짧게 둔다

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/**
 * 세션을 만들고 httpOnly 쿠키로 내려준다. DB 에는 토큰의 해시만 저장한다.
 * impersonated: 관리자 대행 로그인. 세션을 짧게(IMPERSONATE_HOURS) 두고 대행 표시 쿠키를 함께 만든다.
 * 회원이 직접 로그인·가입해 세션을 만들 때는 이전 대행 표시를 지운다.
 */
export async function createSession(memberId: number, options: { impersonated?: boolean } = {}): Promise<void> {
  const impersonated = options.impersonated === true;
  const token        = randomBytes(32).toString("base64url");
  const expiresAt    = new Date(Date.now() + (impersonated ? IMPERSONATE_HOURS * 60 * 60 * 1000 : SESSION_DAYS * 24 * 60 * 60 * 1000));
  const store        = await cookies();
  const cookie       = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires: expiresAt };

  await insertSession(memberId, hashToken(token), expiresAt);

  store.set(SESSION_COOKIE, token, cookie);

  if (impersonated) {
    store.set(IMPERSONATION_COOKIE, "1", cookie);
  } else {
    store.delete(IMPERSONATION_COOKIE);
  }
}

/** 지금 세션이 관리자 대행 로그인인가. 대행 중에는 읽음 표시·마지막 로그인 시각 같은 회원 기록을 남기지 않는다. */
export async function isImpersonating(): Promise<boolean> {
  return (await cookies()).has(IMPERSONATION_COOKIE);
}

/** 현재 로그인한 회원. 없거나 만료/정지면 null. 인증이 필요한 모든 곳은 이 함수만 쓴다. */
export const getCurrentMember = cache(async (): Promise<SessionMember | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;

  return token ? findMemberBySessionHash(hashToken(token)) : null;
});

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (token) {
    await deleteSession(hashToken(token));
  }

  store.delete(SESSION_COOKIE);
  store.delete(IMPERSONATION_COOKIE);
}
