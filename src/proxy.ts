import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * 로그인이 필요한 앱 화면에 세션 쿠키 없이 들어오면 화면을 그리기 전에 로그인으로 보낸다.
 * 여기서는 쿠키가 "있는지"만 본다. 세션이 유효한지(만료·정지)는 getCurrentMember() 가 판단한다.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }

  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/home/:path*", "/matches/:path*", "/inquiry/:path*", "/me/:path*"],
};
