import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/features/auth/server/session-cookie";
import { TRAFFIC_SOURCE, VISIT_COOKIE, VISIT_COOKIE_DAYS, parseTrafficSource } from "@/features/marketing/domain/traffic-source";
import { recordVisit } from "@/features/marketing/server/traffic";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 홈 접속 기록(유입 경로). 홈 화면의 TrackVisit 이 열릴 때 한 번 부른다.
 * 로그인한 회원의 접속은 세지 않는다. 기록 id 는 쿠키에 담아 가입할 때 회원에 연결한다.
 * ?src= 없는 접속(direct)은 이미 경로 쿠키가 있으면 기록만 하고 쿠키는 덮어쓰지 않는다(문토에서 온 분이 나중에 주소로 직접 들어와도 문토로 남는다).
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (body === null || typeof body !== "object") {
    return apiFail("잘못된 요청입니다.");
  }

  const { src, key } = body as { src?: unknown; key?: unknown };
  if (typeof key !== "string" || !UUID.test(key)) {
    return apiFail("잘못된 요청입니다.");
  }

  const jar = await cookies();
  if (jar.has(SESSION_COOKIE)) {
    return apiSuccess(null);
  }

  const source = parseTrafficSource(src);
  const id     = await recordVisit(source, key.toLowerCase());

  if (source !== TRAFFIC_SOURCE.DIRECT || !jar.has(VISIT_COOKIE)) {
    jar.set(VISIT_COOKIE, String(id), {
      httpOnly: true,
      sameSite: "lax",
      secure:   process.env.NODE_ENV === "production",
      path:     "/",
      maxAge:   VISIT_COOKIE_DAYS * 24 * 60 * 60,
    });
  }

  return apiSuccess(null);
}
