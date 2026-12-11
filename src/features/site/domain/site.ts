/** 사이트 소개 문구와 공개 주소. 검색·링크 미리보기(메타데이터)의 원본은 여기 한 곳이다. */
export const SITE_NAME         = "Rotable Online";
export const SITE_TAGLINE      = "운영진이 직접 소개하는 온라인 소개팅";
/** 검색 결과 제목. 한국어 검색어(로테이블·온라인 소개팅·로테이션 소개팅)를 앞에 둔다. 브랜드 영문 이름(SITE_NAME)은 앱 이름·공유 카드에 쓴다. */
export const SITE_SEO_TITLE    = "로테이블 온라인 소개팅 | 로테이션 소개팅 운영진이 직접 소개";
export const SITE_DESCRIPTION  = "오프라인 로테이션 소개팅과 와인파티를 운영하는 로테이블의 온라인 소개팅. 운영진이 프로필을 직접 심사하고 선호 조건에 맞는 분만 소개해요. 서로 매칭을 희망할 때만 연락처가 공개되는 진지한 만남.";
/**
 * 검색 키워드(meta keywords). 구글은 이 목록을 보지 않고 네이버는 일부만 참고한다. 순위는 화면 본문·제목·외부 링크가 더 크게 정한다.
 * 실제로 제공하는 것만 적는다(없는 지역·서비스를 넣으면 검색엔진이 스팸으로 볼 수 있다). 가입 가능 지역은 서울·경기·인천.
 */
export const SITE_KEYWORDS     = [
  "로테이블", "Rotable", "로테이블 온라인", "로테이블 소개팅", "로테이블 온라인 소개팅",
  "소개팅", "온라인 소개팅", "로테이션 소개팅", "1:1 로테이션 소개팅", "와인파티", "소개팅 파티",
  "소개팅 앱", "소개팅 어플", "소개팅 사이트", "소개팅 주선", "소개팅 서비스", "매칭 서비스",
  "직장인 소개팅", "20대 소개팅", "30대 소개팅", "서울 소개팅", "경기 소개팅", "인천 소개팅",
  "진지한 만남", "진지한 연애", "검증된 소개팅", "결혼정보회사 대안", "연애",
];
export const SITE_NAME_KO      = "로테이블";

/**
 * 검색 등록 확인 코드(네이버 서치어드바이저·구글 Search Console). 페이지 HTML 에 그대로 보이는 공개 값이라 코드에 둔다.
 * 다른 사이트(예: 테스트 서버)로 확인할 때만 환경변수 NAVER_SITE_VERIFICATION·GOOGLE_SITE_VERIFICATION 으로 바꾼다.
 */
export const SITE_VERIFICATION = {
  naver:  process.env.NAVER_SITE_VERIFICATION ?? "37a7806eed108733115a972c25d03146f37de490",
  google: process.env.GOOGLE_SITE_VERIFICATION ?? "kKYrqLwGKFl3YFRWZQjUXc0oOJtqofjcBRRI7zNI7wQ",
} as const;
export const KAKAO_SUPPORT_URL = "https://open.kakao.com/o/sgOVAPZi";
// 오프라인 로테이블 신청 주소는 관리자가 고치는 DB 값이다(marketing_settings.offline_event_url, OfflinePromoCard 가 읽는다).

/** 안내·초대 멘트와 유입 경로 링크에 적는 서비스 주소. SITE_URL, 없으면 대표 주소(PRODUCTION_URL). 개발 환경에서도 로컬 주소를 멘트에 적지 않는다. */
export const PRODUCTION_URL = "https://online.rotable.kr/"; // 대표 주소. 예전 Railway 주소(rotable-online-production.up.railway.app)는 proxy.ts 가 이 주소로 301 이동시킨다

export function getGuideSiteUrl(): string {
  // Railway 도메인(RAILWAY_PUBLIC_DOMAIN)은 쓰지 않는다: 회원에게 나가는 링크는 늘 대표 주소(online.rotable.kr)여야 한다.
  return process.env.SITE_URL || PRODUCTION_URL;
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
