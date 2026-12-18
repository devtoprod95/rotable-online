import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { ADMIN_COOKIE } from "@/features/admin/server/admin-cookie";
import { renewAdminSession } from "@/features/admin/server/repository";
import { IMPERSONATION_COOKIE, IMPERSONATION_HEADER, SESSION_COOKIE } from "@/features/auth/server/session-cookie";
import { DAY_MS, sessionCookie, sessionExpiry } from "@/features/auth/server/session-policy";
import { renewMemberSession } from "@/features/member/server/repository";

export async function POST(request: Request) {
  const scope = request.headers.get("x-renew-session");
  if (scope !== "admin" && scope !== "member") {
    return new Response(null, { status: 400 });
  }

  const admin = scope === "admin";
  const store = await cookies();
  const name  = admin ? ADMIN_COOKIE : SESSION_COOKIE;
  const token = store.get(name)?.value;

  // 새 일반 회원 토큰만 연장한다. 표시 쿠키가 없어도 대행 토큰은 연장할 수 없다.
  if (token && (admin || (token.startsWith("m.") && !store.has(IMPERSONATION_COOKIE) && !request.headers.has(IMPERSONATION_HEADER)))) {
    const now       = new Date();
    const expiresAt = sessionExpiry(now.getTime());
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const renew     = admin ? renewAdminSession : renewMemberSession;
    const updated   = await renew(tokenHash, now, new Date(expiresAt.getTime() - DAY_MS), expiresAt);
    if (updated) {
      store.set(name, token, sessionCookie(expiresAt));
    }
  }

  return new Response(null, { status: 204 });
}
