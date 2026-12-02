import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title:       { default: "Rotable Online", template: "%s | Rotable Online" },
  description: "선호 조건에 맞는 이성을 소개받고, 서로 마음이 맞으면 만나는 소개팅",
  icons:       { icon: "/rotable-logo.png", apple: "/rotable-logo.png" },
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
      <body className="bg-app min-h-full flex flex-col">{children}</body>
    </html>
  );
}
