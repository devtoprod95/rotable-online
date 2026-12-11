/** 사이트 소개 문구와 공개 주소. 검색·링크 미리보기(메타데이터)의 원본은 여기 한 곳이다. */
export const SITE_NAME         = "Rotable Online";
export const SITE_TAGLINE      = "운영진이 직접 소개하는 온라인 소개팅";
/** 검색 결과 제목. 한국어 검색어(로테이블·온라인 소개팅·로테이션 소개팅)를 앞에 둔다. 브랜드 영문 이름(SITE_NAME)은 앱 이름·공유 카드에 쓴다. */
export const SITE_SEO_TITLE    = "로테이블 온라인 소개팅 | 로테이션 소개팅 운영진이 직접 소개";
export const SITE_DESCRIPTION  = "오프라인 로테이션 소개팅과 와인파티를 운영하는 로테이블의 온라인 소개팅. 운영진이 프로필을 직접 심사하고 선호 조건에 맞는 분만 소개해요. 서로 매칭을 희망할 때만 연락처가 공개되는 진지한 만남.";
export const SITE_KEYWORDS     = ["소개팅", "온라인 소개팅", "로테이션 소개팅", "로테이블", "Rotable", "소개팅 앱", "소개팅 사이트", "직장인 소개팅", "진지한 만남", "와인파티", "결혼정보", "1:1 소개팅"];
export const SITE_NAME_KO      = "로테이블";
export const KAKAO_SUPPORT_URL = "https://open.kakao.com/o/sgOVAPZi";
// 오프라인 로테이블 신청 주소는 관리자가 고치는 DB 값이다(marketing_settings.offline_event_url, OfflinePromoCard 가 읽는다).

/** 채팅방 안내 멘트에 적는 서비스 주소. 운영 주소(SITE_URL·Railway 도메인)를 쓰고, 개발 환경처럼 둘 다 없으면 운영 주소를 돌려준다(로컬 주소를 안내 멘트에 적지 않도록). */
export const PRODUCTION_URL = "https://online.rotable.kr/"; // 대표 주소. 예전 Railway 주소(rotable-online-production.up.railway.app)는 proxy.ts 가 이 주소로 301 이동시킨다

export function getGuideSiteUrl(): string {
  const { SITE_URL, RAILWAY_PUBLIC_DOMAIN } = process.env;

  return SITE_URL || (RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}/` : PRODUCTION_URL);
}

/**
 * 공개 주소(검색 대표 주소·사이트맵·링크 미리보기). SITE_URL 을 우선하고, 없으면 운영(production)에서는 PRODUCTION_URL, 개발에서는 로컬 주소.
 * Railway 도메인(RAILWAY_PUBLIC_DOMAIN)은 쓰지 않는다: 미리 그려 두는 화면·robots·sitemap 은 빌드 때 만들어지는데 Docker 빌드에는 환경변수가 없어서,
 * 예전에는 로컬 주소(http://localhost:3000)가 대표 주소로 박혀 검색엔진에 나갔다. 운영 대표 주소를 상수로 두어 빌드·실행 어느 쪽이든 같은 값이 되게 한다.
 */
export function getSiteUrl(): URL {
  const { SITE_URL, NODE_ENV } = process.env;
  const raw = SITE_URL || (NODE_ENV === "production" ? PRODUCTION_URL : "http://localhost:3000");

  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}
