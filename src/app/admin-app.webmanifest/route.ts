import type { MetadataRoute } from "next";
import { SPLASH_BACKGROUND } from "@/features/pwa/domain/splash";
import { ADMIN_APP_NAME } from "@/features/pwa/domain/admin-app";

/**
 * 관리자 앱 PWA 설치 정보. 회원 앱(/manifest.webmanifest, id "/")과 id·범위가 달라 휴대폰·PC 에 별개 앱으로 설치된다.
 * 관리자 레이아웃만 metadata.manifest 로 이 주소를 건다. /admin 아래에 두지 않는 것은 관리자 로그인 확인(proxy)을 거치지 않게 하려는 것이다.
 */
export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    id:               "/admin",
    name:             ADMIN_APP_NAME,
    short_name:       ADMIN_APP_NAME,
    description:      "Rotable Online 운영진 전용 관리자 앱",
    lang:             "ko",
    start_url:        "/admin",
    scope:            "/admin",
    display:          "standalone",
    orientation:      "any",
    theme_color:      "#ff2d8a",
    background_color: SPLASH_BACKGROUND, // 안드로이드 시작 화면 바탕(iOS 시작 이미지와 같은 색)
    icons:            [
      { src: "/admin-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/admin-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };

  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json; charset=utf-8" } });
}
