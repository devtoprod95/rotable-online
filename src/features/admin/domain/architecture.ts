/**
 * 관리자 "구조 안내"(/admin/architecture)와 "코드 따라가기"(/admin/code-tour) 화면에 보여 주는 코드 구조 설명.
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
    tables: ["member_accounts", "member_profiles", "member_photos", "member_pref_picks", "member_withdrawals"],
    routes: ["/me/*", "/admin/members", "/api/member/photos · preferences · visibility · reapply", "/api/admin/members/*", "/api/photos/[id]"],
  },
  {
    key:    "introduction",
    name:   "소개",
    icon:   "heart-handshake",
    role:   "운영진 소개, 받은 소개·내가 선택한 분 응답, 서로 매칭 희망, 매칭 점수, 기한 지난 소개 정리",
    tables: ["match_introductions", "match_score_entries", "match_settings"],
    routes: ["/home · /matches/*", "/admin/introductions", "/api/member/introductions · chosen · matches", "/api/admin/members/[id]/introductions · score"],
  },
  {
    key:    "payment",
    name:   "결제",
    icon:   "credit-card",
    role:   "소개권·매칭권 안내와 지급, 주문 내역, 환불, 결제 설정(계좌·프립 링크)",
    tables: ["ticket_plans", "payment_settings", "payment_tickets", "payment_purchases", "payment_refunds"],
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
  { name: "server/",     icon: "server",           holds: "repository(DB 쿼리, 커지면 폴더) + 서비스·검증 함수", rule: "'server-only'. DB 접근은 repository 에서만, 테이블명도 한 곳에서만 쓴다." },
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
  { layer: "저장소",         where: "features/*/server/repository",           does: "Prisma 로 DB 를 읽고 쓴다. snake_case ↔ camelCase 변환도 여기서만 한다." },
  { layer: "DB",             where: "public_online 스키마(PostgreSQL)",        does: "테이블 구조의 원본은 db/migrations." },
];

/** 의존 규칙. */
export const DEPENDENCY_RULES: string[] = [
  "방향은 app → features → shared 하나뿐이다. shared 는 features 를 import 하지 않는다(예외: shared/server/prisma.ts 가 느린 쿼리를 system 로그에 남긴다).",
  "원칙: 다른 기능의 테이블은 직접 쿼리하지 않고 그 기능의 server 함수를 부른다. 현재 소개 저장소와 결제 저장소는 서로의 테이블(payment_tickets, match_introductions)을 직접 조회하는 쿼리가 있어 점차 줄인다.",
  "기능끼리 서로 import 해 순환하지 않게 한다. 두 기능 이상이 쓰는 코드는 shared 로 올린다.",
  "새 기능은 features/<기능>/ 폴더를 만들고 components·domain·server 로 나눈다. 이 화면과 docs/dev-patterns.md 도 함께 고친다.",
];

/** Next.js 에서 파일 이름이 뜻하는 것(라라벨 감각으로 옮긴 설명). */
export const NEXT_BASICS: { name: string; meaning: string; laravel: string }[] = [
  { name: "app/…/page.tsx",              meaning: "화면. 폴더 경로가 곧 주소다(app/me/visibility/page.tsx → /me/visibility). 기본은 서버에서 실행되어 DB 를 바로 읽고 HTML 로 내려보낸다.", laravel: "web.php 의 Route + 컨트롤러 index() + Blade 뷰를 한 파일에" },
  { name: "app/api/…/route.ts",          meaning: "API. 파일 안의 GET·POST·PUT·DELETE 함수가 각각 그 메서드의 요청을 받는다. 폴더 경로가 곧 주소다.",                                laravel: "api.php 의 Route + 컨트롤러 메서드" },
  { name: "layout.tsx",                  meaning: "하위 모든 화면을 감싸는 공통 틀(머리글·메뉴). 이동해도 다시 그려지지 않는다.",                                                 laravel: "Blade 레이아웃(@extends)" },
  { name: "error.tsx · not-found.tsx",   meaning: "화면에서 오류가 났을 때 / 없는 주소일 때 보여 줄 화면.",                                                                       laravel: "resources/views/errors/500·404" },
  { name: "(site) · (panel) 괄호 폴더",   meaning: "주소에는 나타나지 않고 레이아웃만 묶는 폴더. (site)=회원 사이트, (panel)=로그인 후 관리자 화면.",                               laravel: "Route::group(['middleware'=>…]) 로 묶음" },
  { name: "[id] 대괄호 폴더",             meaning: "주소의 변수. members/[id]/page.tsx 는 /members/12 처럼 받는다. 값은 함수의 params 로 들어온다.",                               laravel: "Route 의 {id}" },
  { name: "'use client' 파일",           meaning: "맨 위에 이 줄이 있으면 브라우저에서도 실행된다(클릭·입력·상태). 없으면 서버에서만 실행되는 서버 컴포넌트다. 버튼·폼 같은 말단에만 붙인다.", laravel: "서버에서 렌더링된 Blade 와, 그 위에 붙인 JS(Alpine·Vue) 의 구분과 비슷" },
  { name: "src/proxy.ts",                meaning: "모든 요청이 화면·API 에 닿기 전에 한 번 거치는 곳.",                                                                           laravel: "전역 Middleware" },
  { name: "src/instrumentation.ts",      meaning: "서버가 켜질 때 한 번 실행된다(예약 작업·큐 등록).",                                                                             laravel: "ServiceProvider::boot() · Kernel 스케줄 등록" },
];

/** 라라벨 계층과 이 프로젝트 위치의 대응. */
export const LARAVEL_MAP: { laravel: string; here: string; where: string; note?: string }[] = [
  { laravel: "routes/web.php · api.php",         here: "폴더 구조 자체",                       where: "src/app/",                                  note: "라우트 파일이 따로 없고 폴더·파일 이름이 주소가 된다." },
  { laravel: "Controller 메서드",                 here: "route.ts 의 POST·PUT 함수 / page.tsx", where: "src/app/api/**/route.ts",                    note: "컨트롤러는 features 가 아니라 app 에 있다. 주소와 파일 위치가 붙어 있어야 해서다." },
  { laravel: "Middleware(auth·can)",             here: "guardMember · guardAdmin · requireAdminPage", where: "features/auth/server · features/admin/server", note: "라우트에 선언하지 않고, 함수 맨 위에서 직접 부른다. 실패하면 응답을 돌려준다." },
  { laravel: "FormRequest(검증)",                 here: "검증 함수",                            where: "features/*/server/*-validator.ts · member-edit.ts", note: "함수가 오류 목록을 돌려주면 route 가 400 으로 응답한다." },
  { laravel: "Service",                          here: "서비스 함수",                          where: "features/*/server/*.ts",                    note: "여러 저장소·알림을 묶는 업무 흐름. 단순한 CRUD 는 서비스 없이 route 가 저장소를 바로 부르기도 한다." },
  { laravel: "Eloquent Model · Repository",      here: "repository",                           where: "features/*/server/repository",              note: "Prisma 로 쿼리한다. 모델 클래스가 아니라 함수 모음이다." },
  { laravel: "Model 상수·스코프·판정 메서드",       here: "domain 의 순수 함수·상수",               where: "features/*/domain/",                        note: "DB·프레임워크를 모르는 코드. 기한·인원·상태 이름." },
  { laravel: "Blade 뷰 · 컴포넌트",                here: "page.tsx + React 컴포넌트",             where: "app/**/page.tsx · features/*/components/",  note: "page.tsx 가 데이터를 읽고, 컴포넌트가 그린다." },
  { laravel: "config/*.php · .env",              here: "환경변수 + domain 상수",                where: ".env · features/*/domain/",                 note: "정책 숫자(기한 3일 등)는 domain 상수 한 곳에 둔다." },
  { laravel: "Migration",                        here: "SQL 파일",                             where: "db/migrations/",                            note: "원본은 SQL. prisma/schema.prisma 는 그것을 옮긴 것(prisma migrate 는 쓰지 않는다)." },
  { laravel: "Scheduler(Kernel schedule)·Queue",  here: "예약 작업·큐",                         where: "features/system/server/",                   note: "서버가 켜질 때 instrumentation.ts 가 등록한다." },
  { laravel: "Service Container(DI)",            here: "없음 — 그냥 import",                    where: "—",                                         note: "클래스를 주입하지 않고 함수를 import 해서 부른다." },
];

/** 실제 화면 하나를 따라가 본 예(프로필 공개 설정). */
export const EXAMPLE_FLOW: { step: string; file: string; does: string }[] = [
  { step: "주소",         file: "app/(site)/(app)/me/visibility/page.tsx",                 does: "/me/visibility 로 들어오면 이 화면이 열린다. 서버에서 로그인 회원을 확인하고 현재 공개 설정을 DB 에서 읽는다." },
  { step: "DB 읽기",      file: "features/member/server/repository/profile.ts → findPublicFields",  does: "화면(page.tsx)이 저장소 함수를 바로 불러 값을 가져온다(서비스 없이)." },
  { step: "그리기",       file: "features/member/components/VisibilityForm.tsx",            does: "'use client' 컴포넌트. 체크박스를 누르고 저장 버튼을 누르면 API 로 요청을 보낸다." },
  { step: "API 주소",     file: "app/api/member/visibility/route.ts → PUT",                 does: "컨트롤러 역할. guardMember 로 회원·상태를 확인하고 받은 값을 정리한다." },
  { step: "규칙",         file: "features/member/domain/profile-visibility.ts → normalizeVisibility", does: "공개 가능한 항목만 남기는 판정 규칙. DB 를 모르는 순수 함수다." },
  { step: "DB 쓰기",      file: "features/member/server/repository/profile.ts → updatePublicFields", does: "Prisma 로 member_profiles 를 고친다. 결과를 route 가 JSON 으로 응답한다." },
];

/** 이 구조가 따른 패턴과 채택 정도. 정식 아키텍처 이름을 붙이지 않고, 어디까지 따랐는지를 솔직하게 적는다. */
export const ADOPTED_PATTERNS: { name: string; level: "채택" | "일부" | "안 함"; how: string }[] = [
  { name: "기능 단위 구조 (Feature-based, colocation)", level: "채택", how: "폴더를 기술 종류가 아니라 기능으로 나눈다. 한 기능의 화면·규칙·서버 코드가 features/<기능>/ 한 곳에 있다. React·Next.js 커뮤니티에서 가장 흔히 권하는 방식." },
  { name: "계층형 (Layered Architecture)",             level: "채택", how: "화면·API(app) → 서비스·검증 → 저장소 → DB 순으로만 부른다. 라라벨의 Controller → Service → Repository → Model 과 같은 계열." },
  { name: "모듈형 모놀리스 (Modular Monolith)",         level: "일부", how: "배포는 하나이고 코드는 기능별 모듈로 나눈다. 모듈 사이 방향 규칙(app → features → shared)은 있지만 도구로 강제하지는 않는다." },
  { name: "순수 도메인 분리 (DDD·Clean 의 domain)",     level: "일부", how: "domain/ 에 DB·프레임워크를 모르는 순수 규칙·상수만 둔다. 엔티티·애그리거트·유스케이스 같은 정식 DDD 요소는 쓰지 않는다." },
  { name: "Feature-Sliced Design (FSD)",               level: "안 함", how: "app/pages/widgets/features/entities/shared 의 엄격한 층 이름과 규칙은 따르지 않는다. 폴더 이름만 비슷하다." },
  { name: "Clean·Hexagonal (포트와 어댑터)",            level: "안 함", how: "저장소를 인터페이스 뒤에 숨기지 않고 함수를 직접 import 한다. 의존성 주입도 없다." },
];

/** 구조 안내의 "한눈에 보기". 자주 여는 폴더만 추린다(전체 목록이 아니다). */
export const PROJECT_TREE = `src/
├─ app/                         주소 = 폴더 (page·layout·route.ts 만)
│  ├─ (site)/                   회원 화면  (/home, /matches, /me …)
│  ├─ admin/(panel)/            관리자 화면 (/admin/members …)
│  └─ api/                      API        (/api/member/…, /api/admin/…)
├─ features/<기능>/             기능 하나의 모든 코드
│  ├─ components/               화면 조각
│  ├─ domain/                   규칙·상수·타입 (순수 TS)
│  ├─ server/                   서버 전용
│  │  └─ repository/            DB 쿼리 (Prisma)
│  └─ lib/                      브라우저에서도 쓰는 헬퍼
├─ shared/                      여러 기능이 같이 쓰는 것
│  ├─ components/               공용 UI (form-ui, Modal, admin/ …)
│  ├─ lib/                      request, format-date, pagination …
│  └─ server/prisma.ts          DB 연결
└─ generated/prisma/            자동 생성 (고치지 않음)

db/migrations/                  테이블 구조의 원본 SQL
prisma/schema.prisma            그 SQL 을 옮긴 Prisma 스키마
docs/                           서비스·디자인·개발 문서

기능: admin · auth · member · introduction · payment · push · pwa · site · system · marketing`;

/** 코드 따라가기의 "화면에서 코드 찾기". 주소·버튼·함수 이름에서 파일로 가는 순서. */
export const CODE_FINDING: { want: string; how: string; example: string }[] = [
  { want: "이 화면의 코드",        how: "주소를 그대로 폴더로 바꾼다. 관리자는 admin/(panel)/, 회원은 (site)/ 아래에 있다. () 폴더는 주소에 나오지 않는다.", example: "/admin/members → src/app/admin/(panel)/members/page.tsx" },
  { want: "목록·상세의 [id]",      how: "주소의 숫자 자리는 [id] 폴더다.",                                                                       example: "/admin/members/13 → members/[id]/page.tsx" },
  { want: "버튼이 부르는 API",     how: "버튼 컴포넌트에서 adminRequest·request 의 주소를 찾고, 그 주소를 api/ 폴더로 바꾼다.",                     example: "/api/admin/members/13/approve → api/admin/members/[id]/approve/route.ts" },
  { want: "API 가 하는 일",        how: "route.ts 의 GET·POST·PUT·DELETE 함수를 읽는다. 권한 확인 → 본문 읽기(readJsonBody) → 검증 → 저장소 함수 순서다.", example: "approveMember(id, limit)" },
  { want: "DB 를 읽고 쓰는 곳",    how: "저장소 함수 이름을 features/<기능>/server/repository 에서 찾는다. import 경로가 어느 기능인지 알려 준다.",   example: "member/server/repository/admin-detail.ts" },
  { want: "화면에 보이는 문구·상태 이름", how: "화면 문자열을 검색한다. 상태 이름·규칙은 features/<기능>/domain/ 한 곳에 있다.",                    example: "MEMBER_STATUS_LABEL → member/domain/member-options.ts" },
  { want: "함수가 쓰이는 곳",       how: "편집기의 \"모든 참조 찾기\" 또는 함수 이름으로 전체 검색한다. 이름이 겹치지 않게 지어 두었다.",            example: "grep -rn \"listMembersForAdmin\" src" },
];
