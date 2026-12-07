import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/features/site/domain/site";

/** 공개 화면 목록. 로그인이 필요한 화면은 넣지 않는다. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl().origin;

  return [
    { url: `${base}/`,        changeFrequency: "weekly",  priority: 1 },
    { url: `${base}/signup`,  changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/login`,   changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/terms`,   changeFrequency: "yearly",  priority: 0.3 },
    { url: `${base}/privacy`, changeFrequency: "yearly",  priority: 0.3 },
  ];
}
