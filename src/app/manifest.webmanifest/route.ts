import type { MetadataRoute } from "next";
import { SPLASH_BACKGROUND } from "@/features/pwa/domain/splash";
import { SITE_DESCRIPTION, SITE_NAME } from "@/features/site/domain/site";

/**
 * PWA 설치 정보(웹 앱 매니페스트). 회원 화면((site) 레이아웃)만 metadata.manifest 로 이 주소를 건다.
 * app/manifest.ts 파일 규칙을 쓰면 관리자 화면에도 자동으로 걸리므로, 일반 경로로 둔다.
 */
export function GET(): Response {
  const manifest: MetadataRoute.Manifest = {
    id:               "/",
    name:             SITE_NAME,
    short_name:       SITE_NAME,
    description:      SITE_DESCRIPTION,
    lang:             "ko",
    start_url:        "/home",
    scope:            "/",
    display:          "standalone",
    orientation:      "portrait",
    theme_color:      "#ff2d8a",
    background_color: SPLASH_BACKGROUND, // 안드로이드 시작 화면 바탕(iOS 시작 이미지와 같은 색)
    icons:            [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };

  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json; charset=utf-8" } });
}
