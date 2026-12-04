import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/features/site/domain/site";

/** 검색 봇 안내. 공개 화면(소개·로그인·가입)만 열고, 로그인이 필요한 화면·관리자·API 는 막는다. */
export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl().origin;

  return {
    rules:   [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/home", "/matches", "/me", "/picks", "/tickets", "/reapply", "/inquiry"] }],
    sitemap: `${base}/sitemap.xml`,
    host:    base,
  };
}
