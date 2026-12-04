import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE } from "@/features/admin/server/admin-cookie";
import { SESSION_COOKIE } from "@/features/auth/server/session-cookie";

/**
 * 로그인이 필요한 화면에 세션 쿠키 없이 들어오면 화면을 그리기 전에 로그인으로 보낸다.
 * 여기서는 쿠키가 "있는지"만 본다. 유효한지(만료·정지·서명)는 getCurrentMember() / getCurrentAdmin() 이 판단한다.
 * 관리자 화면(/admin)은 회원 로그인과 별개로 관리자 쿠키를 본다. 로그인 화면(/admin/login)은 통과시킨다.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login" || request.cookies.has(ADMIN_COOKIE)) {
      return NextResponse.next();
    }

    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  if (request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/home/:path*", "/matches/:path*", "/inquiry/:path*", "/me/:path*", "/reapply/:path*", "/picks/:path*", "/tickets/:path*", "/admin/:path*"],
};
