/**
 * 관리자 "구조 안내" 화면(/admin/architecture)에 보여 주는 코드 구조 설명.
 * 폴더를 만들거나 옮기면 여기도 고친다. 규칙 원본은 docs/dev-patterns.md 의 "디렉터리 규칙".
 */

export interface FeatureInfo {
  key:    string;
  name:   string;
  icon:   string;
  role:   string;
  tables: string[]; // 이 기능이 소유한 DB 테이블(public_online)
  routes: string[]; // 이 기능을 쓰는 화면·API 주소
}

export const FEATURES: FeatureInfo[] = [
  {
    key:    "auth",
    name:   "회원 인증",
    icon:   "login",
    role:   "회원 가입·로그인·로그아웃, 세션 쿠키, 비밀번호 변경, 탈퇴, 약관 동의, 관리자의 회원 대리 로그인",
    tables: ["member_sessions", "member_consents"],
    routes: ["/login · /signup", "/api/auth/*", "/api/member/password · withdraw"],
  },
  {
    key:    "member",
    name:   "회원",
    icon:   "users",
    role:   "프로필·사진·선호 조건·공개 범위·상태(심사·승인·정지·탈퇴), 관리자 회원 목록·수정, 개발용 더미 회원",
    tables: ["member_accounts", "member_profiles", "member_photos", "member_pref_picks"],
    routes: ["/me/*", "/picks", "/admin/members", "/api/member/photos · preferences · pref-picks · visibility · reapply", "/api/admin/members/*", "/api/photos/[id]"],
  },
  {
    key:    "introduction",
    name:   "소개",
    icon:   "heart-handshake",
    role:   "운영진 소개, 받은 소개·내가 선택한 분 응답, 서로 매칭 희망, 매칭 점수, 기한 지난 소개 정리",
    tables: ["match_introductions", "match_score_entries"],
    routes: ["/home · /matches/*", "/admin/introductions", "/api/member/introductions · chosen · matches", "/api/admin/members/[id]/introductions · score"],
  },
  {
    key:    "payment",
    name:   "결제",
    icon:   "credit-card",
    role:   "이용권·매칭권 안내와 지급, 주문 내역, 환불, 결제 설정(계좌·프립 링크)",
    tables: ["ticket_plans", "payment_settings", "payment_orders", "payment_grants", "payment_refunds"],
    routes: ["/tickets/*", "/admin/payments · refunds", "/api/admin/grants · payments · payment-settings"],
  },
  {
    key:    "push",
    name:   "푸시 알림",
    icon:   "bell",
    role:   "회원·관리자 웹 푸시 구독과 발송, 알림 문구, 앱 아이콘 배지",
    tables: ["member_push_subscriptions", "admin_push_subscriptions"],
    routes: ["/me/notifications", "/api/member/push", "/api/admin/push"],
  },
  {
    key:    "pwa",
    name:   "앱 설치",
    icon:   "device-mobile",
    role:   "홈 화면에 추가 안내(회원·관리자), 서비스 워커 등록",
    tables: [],
    routes: ["/manifest.webmanifest", "/admin-app.webmanifest", "/admin/app-setup"],
  },
  {
    key:    "site",
    name:   "사이트 틀",
    icon:   "layout",
    role:   "랜딩 페이지 머리글, 회원 앱의 상단·하단 메뉴, 사이트 이름·문의 링크",
    tables: [],
    routes: ["/", "(site) 레이아웃"],
  },
  {
    key:    "admin",
    name:   "관리자 계정",
    icon:   "user-cog",
    role:   "관리자 계정·역할·권한, 관리자 로그인 세션, 접속 현황, 관리자 화면 틀(사이드바)과 메뉴 정의",
    tables: ["admin_accounts", "admin_roles", "admin_account_roles", "admin_role_pages", "admin_sessions"],
    routes: ["/admin/login", "/admin/admins · roles", "/api/admin/login · logout · admins · roles · presence"],
  },
  {
    key:    "system",
    name:   "시스템 운영",
    icon:   "server-2",
    role:   "예약 작업(매시간 기한 처리 등), 작업 큐, 느린 쿼리·오류 로그, 서버 모니터링, 실시간 알림(SSE), 오류 텔레그램 알림",
    tables: ["system_job_runs", "system_logs"],
    routes: ["/admin/server", "/api/admin/server/*", "/api/errors", "/api/health", "/api/member/events"],
  },
];

/** 기능 폴더 안의 하위 폴더. 어디에 무엇을 두는지의 규칙. */
export const FEATURE_FOLDERS: { name: string; icon: string; holds: string; rule: string }[] = [
  { name: "components/", icon: "layout-dashboard", holds: "그 기능의 화면 조각(회원용·관리자용 모두)",      rule: "상호작용이 필요한 말단만 'use client'. 서버 전용 코드는 import 하지 않는다." },
  { name: "domain/",     icon: "ruler-2",          holds: "상수·타입·상태 이름·판정 규칙(순수 TS)",         rule: "프레임워크·DB 를 import 하지 않는다. 같은 판정 규칙은 여기 한 곳에만 둔다." },
  { name: "server/",     icon: "server",           holds: "repository.ts(DB 쿼리) + 서비스·검증 함수",     rule: "'server-only'. DB 접근은 repository 에서만, 테이블명도 한 곳에서만 쓴다." },
  { name: "lib/",        icon: "tools",            holds: "브라우저에서도 쓰는 헬퍼(필요한 기능만 둔다)",     rule: "서버 전용 코드를 import 하지 않는다." },
];

/** 최상위 폴더. */
export const TOP_FOLDERS: { name: string; icon: string; holds: string }[] = [
  { name: "src/app/",              icon: "route",         holds: "주소와 1:1 로 연결되는 page·layout·route.ts 만 둔다. 로직은 features 의 함수를 불러 쓰기만 한다." },
  { name: "src/features/<기능>/",  icon: "packages",      holds: "기능 하나를 고칠 때 열어야 하는 모든 코드(화면·규칙·서버)." },
  { name: "src/shared/",           icon: "building-bridge", holds: "여러 기능이 같이 쓰는 것. 입력창·모달·페이지네이션·응답 형식·Prisma 연결. 기능을 import 하지 않는다." },
  { name: "src/generated/",        icon: "file-code",     holds: "Prisma 클라이언트(자동 생성, git 제외)." },
  { name: "src/instrumentation.ts · proxy.ts", icon: "plug", holds: "Next.js 가 정해진 위치에서만 읽는 파일(서버 시작 시 예약 작업 등록, 요청 가로채기)." },
  { name: "db/migrations/",        icon: "database",      holds: "테이블 구조의 원본 SQL. prisma/schema.prisma 는 이것을 옮긴 것." },
  { name: "docs/",                 icon: "book-2",        holds: "서비스·도메인·디자인·개발 패턴 문서." },
];

/** 요청 하나가 지나가는 길. 위에서 아래로만 부른다. */
export const REQUEST_FLOW: { layer: string; where: string; does: string }[] = [
  { layer: "화면·API 주소",  where: "app/**/page.tsx · route.ts",             does: "요청을 받는다. 로그인·권한을 확인하고(guardMember·guardAdmin·requireAdminPage) 아래 계층을 부른다." },
  { layer: "검증",           where: "features/*/server/ 의 검증 함수",     does: "입력값을 검사한다. 실패하면 400 과 필드별 오류를 돌려준다." },
  { layer: "서비스",         where: "features/*/server/*.ts",                 does: "업무 흐름을 처리한다. 여러 저장소를 조합하고, 다른 기능의 server 를 부를 수 있다." },
  { layer: "규칙",           where: "features/*/domain/*.ts",                 does: "기한·인원·상태 이름 같은 판정 규칙과 상수. 서비스와 화면이 같은 값을 읽는다." },
  { layer: "저장소",         where: "features/*/server/repository.ts",        does: "Prisma 로 DB 를 읽고 쓴다. snake_case ↔ camelCase 변환도 여기서만 한다." },
  { layer: "DB",             where: "public_online 스키마(PostgreSQL)",        does: "테이블 구조의 원본은 db/migrations." },
];

/** 의존 규칙. */
export const DEPENDENCY_RULES: string[] = [
  "방향은 app → features → shared 하나뿐이다. shared 는 features 를 import 하지 않는다(예외: shared/server/prisma.ts 가 느린 쿼리를 system 로그에 남긴다).",
  "원칙: 다른 기능의 테이블은 직접 쿼리하지 않고 그 기능의 server 함수를 부른다. 현재 소개 저장소와 결제 저장소는 서로의 테이블(payment_orders, match_introductions)을 직접 조회하는 쿼리가 있어 점차 줄인다.",
  "기능끼리 서로 import 해 순환하지 않게 한다. 두 기능 이상이 쓰는 코드는 shared 로 올린다.",
  "새 기능은 features/<기능>/ 폴더를 만들고 components·domain·server 로 나눈다. 이 화면과 docs/dev-patterns.md 도 함께 고친다.",
];
