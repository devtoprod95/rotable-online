import "server-only";

export const DAY_MS = 24 * 60 * 60 * 1000;

export function sessionExpiry(now = Date.now()): Date {
  return new Date(now + 365 * DAY_MS);
}

export function sessionCookie(expires: Date) {
  return {
    httpOnly: true,
    secure:   process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path:     "/",
    expires,
  };
}
