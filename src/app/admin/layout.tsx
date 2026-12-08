import "@tabler/core/dist/css/tabler.min.css";
import "@tabler/icons-webfont/dist/tabler-icons.min.css";
import "./admin.css";
import { splashImages } from "@/features/pwa/domain/splash";
import type { Metadata } from "next";
import { getSiteUrl } from "@/features/site/domain/site";
import { AdminProgress } from "@/features/admin/components/AdminProgress";
import type { ReactNode } from "react";

/**
 * 관리자 화면의 루트 레이아웃. 회원 사이트((site))와 완전히 따로 만든다.
 * 관리자는 Tabler UI(Bootstrap 기반)를 쓰고 회원 사이트는 Tailwind 를 쓰는데, 둘의 전역 CSS 가 섞이지 않도록
 * 루트 레이아웃을 나눴다. 그래서 관리자에서는 Tailwind 클래스(brand-*)를 쓰지 않는다.
 * Tabler 는 npm 패키지(@tabler/core, @tabler/icons-webfont)를 설치해 쓴다. CDN 을 쓰지 않는다. (rotable 오프라인 관리자와 같은 Tabler)
 */
export const metadata: Metadata = {
  metadataBase:    getSiteUrl(),
  title:           { default: "관리자", template: "%s | Rotable Online 관리자" },
  description:     "Rotable Online 운영진 전용 관리자 화면입니다. 회원 심사, 소개, 결제를 관리합니다.",
  // 검색에는 노출하지 않는다. 링크 공유 미리보기(og)는 이 설정과 상관없이 읽힌다.
  robots:          { index: false, follow: false },
  manifest:        "/admin-app.webmanifest", // 관리자 앱(PWA) 설치 정보. 회원 앱과 별개 앱으로 설치된다(src/app/admin-app.webmanifest/route.ts)
  applicationName: "Rotable(On) Admin",
  appleWebApp:     { capable: true, title: "Rotable(On) Admin", statusBarStyle: "black-translucent", startupImage: splashImages("admin") /* iOS 시작 화면(src/features/pwa/domain/splash.ts) */ },
  // Next 16 은 mobile-web-app-capable 만 내보낸다. iOS 는 예전 이름이 있어야 시작 화면(startupImage)을 보여 줘서 직접 넣는다.
  other:           { "apple-mobile-web-app-capable": "yes" },
  icons:           {
    // 브라우저 탭 파비콘도 관리자 로고(로고 아래 ADMIN). 회원 화면 파비콘(/favicon.ico)은 (site) 레이아웃에서만 건다.
    icon:  [{ url: "/admin-favicon-32.png", sizes: "32x32", type: "image/png" }, { url: "/admin-favicon-48.png", sizes: "48x48", type: "image/png" }, { url: "/admin-icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/admin-apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph:       {
    type:        "website",
    locale:      "ko_KR",
    siteName:    "Rotable Online 관리자",
    title:       "Rotable Online 관리자",
    description: "Rotable Online 운영진 전용 관리자 화면입니다.",
    images:      [{ url: "/og-image.png", width: 1200, height: 630, alt: "Rotable Online 로고" }],
  },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" data-bs-theme="light" suppressHydrationWarning>
      <head>
        {/* 접어 둔 사이드바를 첫 화면부터 접힌 채로 그린다(깜빡임 방지). 키는 AdminSidebar 의 FOLD_KEY */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem("admin.sidebar")==="folded")document.documentElement.setAttribute("data-bs-sidebar","folded")}catch(e){}` }} />
        {/* React 가 연결되기 전에도 저장한 카드 상태로 그린다. */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const rules = [];
            for (const key of Object.keys(localStorage)) {
              if (!key.startsWith("admin.card.")) continue;
              const saved = localStorage.getItem(key);
              if (saved !== "true" && saved !== "false") continue;

              const selector = '[data-admin-card="' + CSS.escape(key) + '"][data-expanded]:not([data-restored])';
              const hidden = saved === "true" ? "closed" : "open";
              const shown = saved === "true" ? "open" : "closed";
              rules.push(selector + ' { --adm-card-' + hidden + '-display: none; --adm-card-' + shown + '-display: initial; }');
            }
            if (rules.length) {
              const style = document.createElement("style");
              style.textContent = rules.join("\\n");
              document.head.appendChild(style);
            }
          } catch {
            // localStorage 를 막은 브라우저(사생활 보호 모드 등)에서는 저장된 접힘 상태 없이 기본 모양으로 그린다. 화면 표시만 다르고 기능에는 영향이 없다.
          }
        ` }} />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"
        />
        {/* 로고 글꼴 Lilita One. 회원 사이트와 같은 서브셋 */}
        <style>{`@font-face{font-family:'Lilita One';font-style:normal;font-weight:400;font-display:swap;src:url('/fonts/lilita-one-latin.woff2') format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD;}`}</style>
        <link rel="preload" href="/fonts/lilita-one-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <style>{`:root{--tblr-font-sans-serif:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}`}</style>
      </head>
      {/* 브라우저 확장 프로그램이 body 에 속성을 붙여도 hydration 경고를 내지 않는다(body 자신의 속성에만 적용된다). */}
      <body className="antialiased" suppressHydrationWarning>
        {children}
        <AdminProgress />
      </body>
    </html>
  );
}
