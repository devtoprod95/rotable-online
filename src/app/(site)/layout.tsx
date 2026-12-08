import { splashImages } from "@/features/pwa/domain/splash";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ServiceWorkerRegister } from "@/features/pwa/components/ServiceWorkerRegister";
import { SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TAGLINE, getSiteUrl } from "@/features/site/domain/site";

export const metadata: Metadata = {
  metadataBase:    getSiteUrl(),
  applicationName: SITE_NAME,
  title:           { default: `${SITE_NAME} | ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description:     SITE_DESCRIPTION,
  keywords:        SITE_KEYWORDS,
  manifest:        "/manifest.webmanifest", // PWA 설치 정보(src/app/manifest.webmanifest/route.ts). 회원 화면에만 건다
  appleWebApp:     { capable: true, title: SITE_NAME, statusBarStyle: "default", startupImage: splashImages("member") /* iOS 시작 화면(src/features/pwa/domain/splash.ts) */ },
  // Next 16 은 appleWebApp.capable 을 표준 이름(mobile-web-app-capable)으로만 내보낸다. iOS 는 예전 이름이 있어야 시작 화면(startupImage)을 보여 주므로 직접 넣는다.
  other:           { "apple-mobile-web-app-capable": "yes" },
  icons:           {
    // 파비콘은 public/favicon.ico 를 여기서만 건다(app/favicon.ico 파일 규칙을 쓰면 관리자 화면에도 걸린다).
    icon:  [{ url: "/favicon.ico", sizes: "any" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/icon-512.png", sizes: "512x512", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph:       {
    type:        "website",
    locale:      "ko_KR",
    siteName:    SITE_NAME,
    title:       `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images:      [{ url: "/og-image.png", width: 1200, height: 630, alt: `${SITE_NAME} 로고` }],
  },
  twitter:         {
    card:        "summary_large_image",
    title:       `${SITE_NAME} | ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images:      ["/og-image.png"],
  },
};

export const viewport: Viewport = {
  themeColor:  "#ff2d8a",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <head>
        {/* 로고 폰트 Lilita One (SIL OFL). rotable 과 같은 서브셋. CSS 파일이 아니라 여기에 두어 /fonts 경로가 항상 사이트 기준으로 풀린다. */}
        <style>{`@font-face{font-family:'Lilita One';font-style:normal;font-weight:400;font-display:swap;src:url('/fonts/lilita-one-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`}</style>
        <link rel="preload" href="/fonts/lilita-one-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"
        />
      </head>
      {/* 브라우저 확장 프로그램이 body 에 속성을 붙여도 hydration 경고를 내지 않는다(body 자신의 속성에만 적용된다). */}
      <body className="bg-app min-h-full flex flex-col" suppressHydrationWarning>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
