import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import {
  deleteSession,
  findMemberBySessionHash,
  insertSession,
  type SessionMember,
} from "@/server/repositories/member";

const SESSION_DAYS = 30;

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/** 세션을 만들고 httpOnly 쿠키로 내려준다. DB 에는 토큰의 해시만 저장한다. */
export async function createSession(memberId: number): Promise<void> {
  const token     = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  await insertSession(memberId, hashToken(token), expiresAt);

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax",
    path:     "/",
    expires:  expiresAt,
  });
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
}
