/** 사이트 소개 문구와 공개 주소. 검색·링크 미리보기(메타데이터)의 원본은 여기 한 곳이다. */
export const SITE_NAME         = "Rotable Online";
export const SITE_TAGLINE      = "운영진이 직접 소개하는 온라인 소개팅";
export const SITE_DESCRIPTION  = "선호 조건에 맞는 이성을 운영진이 직접 소개해 드려요. 서로 마음이 맞을 때만 만남으로 이어지는 진정성 있는 온라인 소개팅 서비스입니다.";
export const SITE_KEYWORDS     = ["소개팅", "온라인 소개팅", "진지한 만남", "결혼정보", "로테이블", "Rotable"];
export const KAKAO_SUPPORT_URL = "https://open.kakao.com/o/sgOVAPZi";
// 오프라인 로테이블 신청 주소는 관리자가 고치는 DB 값이다(marketing_settings.offline_event_url, OfflinePromoCard 가 읽는다).

/** 채팅방 안내 멘트에 적는 서비스 주소. 운영 주소(SITE_URL·Railway 도메인)를 쓰고, 개발 환경처럼 둘 다 없으면 운영 주소를 돌려준다(로컬 주소를 안내 멘트에 적지 않도록). */
export const PRODUCTION_URL = "https://rotable-online-production.up.railway.app/";

export function getGuideSiteUrl(): string {
  const { SITE_URL, RAILWAY_PUBLIC_DOMAIN } = process.env;

  return SITE_URL || (RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}/` : PRODUCTION_URL);
}

/** 공개 주소. SITE_URL 을 우선하고, 없으면 Railway 가 주는 도메인, 그것도 없으면 로컬 주소. */
export function getSiteUrl(): URL {
  const { SITE_URL, RAILWAY_PUBLIC_DOMAIN } = process.env;
  const raw = SITE_URL || (RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}` : "http://localhost:3000");

  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}
