import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE } from "@/features/admin/server/admin-cookie";
import { SESSION_COOKIE } from "@/features/auth/server/session-cookie";

/** 로그인이 필요한 화면(쿠키 확인 대상). */
const PROTECTED = ["/home", "/matches", "/inquiry", "/me", "/reapply", "/picks", "/tickets"];

/**
 * 예전 Railway 주소(*.up.railway.app)로 들어온 화면 요청을 대표 주소(SITE_URL, 예: https://online.rotable.kr)로 영구 이동(301)시킨다.
 * 같은 내용이 두 주소로 검색되지 않게 하고, 링크·북마크는 새 주소로 옮긴다. SITE_URL 이 Railway 주소이거나 없으면 아무것도 하지 않는다.
 * API(/api)는 옮기지 않는다: Railway 헬스체크(/api/health)·푸시·예약 작업 호출이 이동 때문에 실패하지 않게 한다.
 */
function canonicalRedirect(request: NextRequest): NextResponse | null {
  const site = process.env.SITE_URL;
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "").split(",")[0].trim().toLowerCase();
  if (!site || !host.endsWith(".up.railway.app") || request.nextUrl.pathname.startsWith("/api")) {
    return null;
  }

  let target: URL;
  try {
    target = new URL(site);
  } catch {
    return null;
  }
  if (target.host.toLowerCase() === host) {
    return null;
  }

  target.pathname = request.nextUrl.pathname;
  target.search   = request.nextUrl.search;

  return NextResponse.redirect(target, 301);
}

/**
 * 로그인이 필요한 화면에 세션 쿠키 없이 들어오면 화면을 그리기 전에 로그인으로 보낸다.
 * 여기서는 쿠키가 "있는지"만 본다. 유효한지(만료·정지·서명)는 getCurrentMember() / getCurrentAdmin() 이 판단한다.
 * 관리자 화면(/admin)은 회원 로그인과 별개로 관리자 쿠키를 본다. 로그인 화면(/admin/login)은 통과시킨다.
 */
export function proxy(request: NextRequest) {
  const moved = canonicalRedirect(request);
  if (moved !== null) {
    return moved;
  }

  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login" || request.cookies.has(ADMIN_COOKIE)) {
      return NextResponse.next();
    }

    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (!PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) || request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

// 대표 주소 이동 때문에 화면 요청 전체를 본다. 정적 파일(_next·이미지·아이콘 등)은 빼서 비용을 줄인다(이 파일들은 옮기지 않아도 검색에 문제가 없다).
export const config = {
  matcher: ["/((?!_next/|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|js|css|txt|xml|webmanifest|woff2?)$).*)"],
};
