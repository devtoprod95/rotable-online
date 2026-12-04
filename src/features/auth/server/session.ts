import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { IMPERSONATION_COOKIE, IMPERSONATION_HEADER, IMPERSONATION_SESSION_PREFIX, SESSION_COOKIE } from "@/features/auth/server/session-cookie";
import {
  deleteSession,
  findMemberBySessionHash,
  insertSession,
  touchMemberActivity,
  type SessionMember,
} from "@/features/member/server/repository";

const SESSION_HOURS     = 12; // 로그인한 시각부터 12시간(활동해도 늘어나지 않는다)
const IMPERSONATE_HOURS = 4;  // 관리자 대행 로그인 세션은 짧게 둔다

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

/**
 * 세션을 만들고 httpOnly 쿠키로 내려준다. DB 에는 토큰의 해시만 저장한다.
 * impersonated: 관리자 대행 로그인. 세션을 짧게(IMPERSONATE_HOURS) 두고 대행 표시 쿠키를 함께 만든다.
 * 회원이 직접 로그인·가입해 세션을 만들 때는 이전 대행 표시를 지운다.
 */
export async function createSession(memberId: number, options: { impersonated?: boolean } = {}): Promise<void> {
  const impersonated = options.impersonated === true;
  const token        = randomBytes(32).toString("base64url");
  const expiresAt    = new Date(Date.now() + (impersonated ? IMPERSONATE_HOURS : SESSION_HOURS) * 60 * 60 * 1000);
  const store        = await cookies();
  const cookie       = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires: expiresAt };

  await insertSession(memberId, hashToken(token), expiresAt);

  store.set(SESSION_COOKIE, token, cookie);

  if (impersonated) {
    store.set(IMPERSONATION_COOKIE, "1", cookie);
    // 다른 탭에서 다른 회원으로 대행 로그인해도 이 탭은 이 회원으로 남도록 회원별로 보관한다. 탭이 보낸 회원 번호(IMPERSONATION_HEADER)로 이 쿠키를 골라 쓴다.
    store.set(`${IMPERSONATION_SESSION_PREFIX}${memberId}`, `${token}.${expiresAt.getTime()}`, cookie);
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
  const store   = await cookies();
  const claimed = (await headers()).get(IMPERSONATION_HEADER);

  // 대행 로그인 멀티 탭: 탭이 자기 회원 번호를 실어 보냈으면, session 쿠키(마지막에 전환한 탭의 회원) 대신 그 회원의 보관 쿠키로 확인한다.
  // 그래서 다른 탭이 session 쿠키를 바꿔 놓아도 이 탭은 로그인이 풀리지 않는다.
  if (claimed !== null) {
    const memberId = Number(claimed);
    const token    = store.get(`${IMPERSONATION_SESSION_PREFIX}${memberId}`)?.value.split(".")[0];
    const member   = token ? await findMemberBySessionHash(hashToken(token)) : null;
    if (member !== null && member.id === memberId) {
      return member; // 대행 로그인이라 최근 활동은 기록하지 않는다
    }
  }

  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const member = await findMemberBySessionHash(hashToken(token));

  // 탭이 실어 보낸 회원 번호와 쿠키의 회원이 다르면(그 회원의 대행 세션이 만료됨) 잘못된 회원으로 처리하지 않는다.
  if (member !== null && claimed !== null && Number(claimed) !== member.id) {
    return null;
  }

  // 최근 활동 시각 기록. 관리자 대행 로그인은 회원의 활동이 아니라서 남기지 않는다. 기록 실패가 화면을 막지 않게 한다.
  if (member !== null && !(await isImpersonating())) {
    await touchMemberActivity(member.id).catch(() => undefined);
  }

  return member;
});

/**
 * 이 탭의 회원(대행 로그인)으로 session 쿠키를 되돌린다. 그 회원으로 대행 로그인할 때 보관해 둔 쿠키가 있고 세션이 아직 유효할 때만 된다.
 * 돌려주는 값: ok(바뀌었거나 이미 그 회원) / missing(보관한 쿠키 없음) / expired(만료·정지·삭제됨)
 */
export async function switchImpersonation(memberId: number): Promise<"ok" | "missing" | "expired"> {
  const store = await cookies();
  const saved = store.get(`${IMPERSONATION_SESSION_PREFIX}${memberId}`)?.value;
  if (!saved) {
    return "missing";
  }

  const [token, expires] = saved.split(".");
  const expiresAt         = new Date(Number(expires));
  const member            = token && Number.isFinite(expiresAt.getTime()) && expiresAt.getTime() > Date.now() ? await findMemberBySessionHash(hashToken(token)) : null;
  if (member === null || member.id !== memberId) {
    return "expired";
  }

  const cookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", expires: expiresAt };

  store.set(SESSION_COOKIE, token, cookie);
  store.set(IMPERSONATION_COOKIE, "1", cookie);

  return "ok";
}

/** 대행 로그인을 끝낸다: 지금 회원의 세션과 보관해 둔 쿠키를 지운다. 다른 탭의 다른 회원 대행 세션은 그대로 둔다. */
export async function leaveImpersonation(): Promise<void> {
  const member = await getCurrentMember();

  await destroySession();

  if (member !== null) {
    const store = await cookies();
    store.delete(`${IMPERSONATION_SESSION_PREFIX}${member.id}`);
  }
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  if (token) {
    await deleteSession(hashToken(token));
  }

  store.delete(SESSION_COOKIE);
  store.delete(IMPERSONATION_COOKIE);
}
