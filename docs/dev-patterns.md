# 개발 패턴 (rotable-online)

rotable(Laravel)의 패턴을 Next.js 16 App Router 로 옮긴 기준이다. 코드를 쓰기 전에 `node_modules/next/dist/docs/` 의 해당 가이드를 먼저 읽는다(Next 16 은 기존 지식과 다르다. 예: `middleware` → `proxy`).

## rotable → rotable-online 대응표

| rotable (Laravel) | rotable-online (Next.js) |
|---|---|
| `routes/web.php` (회원) / `routes/admin.php` | `src/app/(member)/…` / `src/app/admin/…` 페이지 + `src/app/api/**/route.ts` |
| Controller (검증·응답 변환만) | Route Handler / Server Action (얇게 유지) |
| FormRequest (`ApiFormRequest`) | `src/features/<기능>/server/*` 의 검증 함수 직접 작성한 검증 함수, 실패 시 400 + 필드별 `data.errors` |
| `app/Services/Rotation/*` (도메인 로직 집중) | `src/features/<기능>/server/*` (서비스) |
| Eloquent Model (`$table` 명시) | `src/features/<기능>/server/repository` (Prisma Client. 파일 하나 또는 용도별 파일 + `index.ts`) + `prisma/schema.prisma` + `src/features/<기능>/domain/*` 상수·타입 |
| Model 상수·스코프·판정 메서드 | `src/features/<기능>/domain/*` 순수 함수·상수 |
| `apiRes()` / `helpersSuccessMessage()` | `src/shared/lib/api-response.ts` |
| Events + Echo (Reverb) | 실시간 수단 **미정** |
| `auth:web` 가드 / 관리자 가드 | `getCurrentMember()` (`src/features/auth/server/session.ts`). 인증이 필요한 곳은 이 함수만 쓴다 |
| Blade + Tabler (관리자) / React + Inertia (회원) | React Server Components 우선, 상호작용만 Client Component |

## 디렉터리 규칙

채택한 패턴: **기능 단위 구조(feature-based)** + **계층형**(화면·API → 서비스 → 저장소 → DB). 모듈형 모놀리스·순수 domain 분리는 일부만 따르고, FSD·Clean/Hexagonal 은 따르지 않는다(관리자 `/admin/architecture` 의 "채택한 패턴").

```
src/
├── app/                  # 라우트만(page·layout·route.ts). 비즈니스 로직을 두지 않는다
├── features/<기능>/      # 기능 단위 묶음. 한 기능을 고칠 때 이 폴더만 열면 된다
│   ├── components/       #   그 기능의 화면 조각(회원용·관리자용 모두)
│   ├── domain/           #   순수 TS. 상수·타입·판정 규칙. 프레임워크/DB 의존 금지
│   ├── server/           #   서버 전용. repository(Prisma 쿼리. 커지면 repository/ 폴더에 용도별 파일 + index.ts) + 서비스·검증
│   └── lib/              #   브라우저에서도 쓰는 헬퍼(필요한 기능만)
├── shared/               # 여러 기능이 같이 쓰는 것
│   ├── components/       #   form-ui, Brand, Modal … / admin/ = 관리자 공용 UI(ui.tsx, AdminModal …)
│   ├── lib/              #   api-response, pagination, format-date …
│   └── server/           #   prisma, redis
├── generated/            # Prisma 클라이언트(git 제외)
├── instrumentation.ts    # Next 가 요구하는 위치
└── proxy.ts              # Next 가 요구하는 위치
```

| 기능 | 담당 |
|---|---|
| `auth` | 회원 가입·로그인·세션·비밀번호·탈퇴·관리자 대리 로그인, 약관 동의 |
| `member` | 회원 프로필·사진·선호 조건·공개 범위·상태, 관리자 회원 목록·수정, 더미 회원 |
| `introduction` | 소개·응답·상호 OK, 매칭 점수, 관리자 소개 관리 |
| `payment` | 소개권·매칭권, 지급·환불·주문 내역, 결제 설정 |
| `push` | 웹 푸시 구독·발송(회원·관리자) |
| `pwa` | 앱 설치 안내, 서비스 워커 등록 |
| `site` | 랜딩, 회원 앱 상단·하단 메뉴 |
| `admin` | 관리자 계정·역할·세션·접속 현황, 관리자 화면 틀 |
| `system` | 예약 작업·큐·로그·서버 모니터링·실시간(SSE)·오류 알림 |

- 의존 방향: `app` → `features/*` → `shared`. `shared` 는 `features` 를 import 하지 않는다. 예외는 `shared/server/prisma.ts` 하나(느린 쿼리를 `system` 로그에 남긴다). 기능끼리는 `server`·`domain` 을 직접 import 할 수 있지만, 서로 순환하지 않게 한다.
- 새 기능은 `features/<기능>/` 폴더를 만들어 위 구조로 둔다. 어느 기능에도 속하지 않고 두 기능 이상이 쓰면 `shared/` 로 올린다.
- 새 최상위 폴더는 승인 없이 만들지 않는다.
- 의존성 추가는 승인 후에만 한다.
- import 는 `@/*` (= `src/*`) 별칭을 쓴다.

## 레이어 규칙

1. **Route Handler / Server Action**: 입력 검증 → 서비스 호출 → `apiRes` 로 응답 변환. 도메인 로직을 넣지 않는다.
2. **Service**: 상태 전이·투표·로테이션 같은 도메인 로직. 여러 저장소를 조합한다.
3. **Domain**: 같은 판정 규칙은 여기 한 곳에만 둔다(소개 기한·매칭권 판정 등). 화면·서비스에서 조건식을 복사하지 않는다.
4. **Repository**: DB 접근과 `snake_case ↔ camelCase` 매핑만 담당한다. 테이블명은 저장소 한 곳에서만 선언한다.

## Next.js 16 규칙

- 서버/클라이언트: 기본은 Server Component. `'use client'` 는 상호작용이 필요한 말단 컴포넌트에만 붙인다.
- 라우트 타입은 전역 `LayoutProps<'/...'>`, `PageProps<'/...'>` 헬퍼를 쓴다(`src/app/(site)/layout.tsx` 참고).
- Route Handler 의 `GET` 은 기본 캐시되지 않는다. 캐시가 필요하면 `use cache` 를 별도 함수로 뺀다.
- API 의 요청 본문(JSON)은 `readJsonBody(request)`(`src/shared/lib/read-json-body.ts`)로 읽는다. 객체가 아니면 빈 객체이고 값은 `unknown` 이라, 필드마다 확인한 뒤 쓴다.
- API 의 동적 경로 `[id]` 는 `parseIdParam(params)`(`src/shared/lib/route-id.ts`)로 읽는다. 양의 정수가 아니면 `null` 이라 404 로 응답한다.
- 인증·인가는 `proxy.ts` 에서 1차 차단하되, 데이터 접근 지점(서비스/저장소)에서도 반드시 다시 확인한다. 관련 가이드: `01-app/02-guides/authentication.md`, `data-security.md`.
- 환경변수 규칙: `01-app/02-guides/environment-variables.md`. 비밀 값은 코드에 쓰지 않는다.

## 응답 형식

`src/shared/lib/api-response.ts` 의 `apiRes()` 로 표준화한다. 성공/실패 모두 `{ success, message, data }` 형태이고 HTTP 상태코드를 함께 보낸다.

## DB 규칙

- 도메인 prefix 테이블명(`event_`, `rotation_`), 단수형·모호한 이름 금지.
- 같은 사실은 한 곳에만 저장한다. "A 를 바꾸면 B 도 바꾼다" 동기화 코드가 필요해 보이면 저장소를 합치는 방안을 먼저 사용자에게 제안한다.
- 마이그레이션 실행·DB 초기화는 사용자 승인 후에만 한다.

## 코드 스타일

- 연속된 `=`, 객체 리터럴 `key:` 뒤 값, `=>` 를 같은 블록 안에서 세로 정렬한다(`.kiro/steering/code-style.md`).
- 이미 정렬이 다른 파일은 건드린 블록만 정렬한다.

## 작업 방식

- 코드 변경 후 빌드·타입체크·린트·테스트·Docker 실행 등 느린 확인은 하지 않는다. 요청받을 때만 실행한다.
- push 는 요청받을 때만 한다. 작업 기록은 요청받을 때 `docs/worklog/YYYY-MM-DD.md` 에 쓴다.

## 회원 가입·로그인 (구현됨)

| 구분 | 위치 |
|---|---|
| 화면 | `src/app/(app)/{home,matches,inquiry,me}`(로그인 필요, 레이아웃에서 인증), `src/app/login`, `src/app/signup`, `src/features/auth/components/{LoginForm,SignupForm}.tsx`, `src/features/member/components/PhotoPicker.tsx`, `src/shared/components/{RangeSlider,MultiChips}.tsx` |
| API | `POST /api/auth/signup`(multipart), `POST /api/auth/login`(JSON), `POST /api/auth/logout`, `GET /api/photos/[id]`(본인 사진만) |
| 선택지·제한값 | `src/features/member/domain/member-options.ts` — 폼과 서버 검증이 같은 정의를 쓴다 |
| 휴대폰 번호 정규화 | `src/shared/lib/phone.ts` — 가입·로그인이 같은 규칙 |
| 서비스 | `src/features/auth/server/auth.ts`(가입·로그인), `session.ts`(세션 쿠키) |
| 저장소 | `src/features/member/server/repository/` — `member_accounts`, `member_profiles`, `member_photos`, `member_sessions` |
| 스키마 | `db/migrations/001_member_init.sql` (되돌리기: `db/down/001_member_init.sql`) |

- **비밀번호**: Node `scrypt` 해시. rotable 의 평문 4자리와 다르게 8자 이상, 영문+숫자. 5회 연속 실패 시 10분 잠금.
- **세션**: 랜덤 토큰을 httpOnly 쿠키로 보내고 DB 에는 SHA-256 해시만 저장(365일, 화면 활동 시 하루 한 번 연장. 대행 로그인은 4시간 고정). 최근 활동은 `member_accounts.last_active_at` 에 1분 간격으로 기록. 로그인 여부는 쿠키가 아니라 DB 로 확인한다.
- **관리자 대행 로그인**(회원 상세의 "이 회원으로 로그인", rotable 의 "회원으로 로그인"과 같은 동작): `POST /api/admin/members/[id]/impersonate` 가 그 회원의 세션(4시간)과 표시 쿠키 `impersonation` 을 만든다. 관리자 로그인은 그대로 유지되고, 이 브라우저의 회원 세션은 대행 세션으로 바뀐다. 정지·탈퇴 회원은 막는다. 회원 화면 맨 위에 "관리자 대행 로그인 중" 배너(`ImpersonationBanner`)와 [대행 종료] 버튼이 보이고, 회원이 직접 로그인·로그아웃하면 표시가 사라진다. 대행 중에는 `last_login_at` 을 갱신하지 않고 읽음 표시(`matches/seen`)도 남기지 않는다. 판정은 `isImpersonating()`(`session.ts`) 한 곳이다.
  - **멀티 대행 로그인(탭마다 다른 회원)**: 쿠키는 모든 탭이 공유하므로 `session` 쿠키만으로는 안 된다. 대행 세션을 만들 때 회원별 쿠키 `imp_{회원id}`(httpOnly, 경로는 전환 주소로 한정)도 보관한다. 대행 화면의 `ImpersonationTabGuard` 가 이 탭의 회원 번호를 sessionStorage 에 기억하고(대행 시작 시 주소의 `?as=` 로 받는다), 탭이 다시 보일 때 `POST /api/auth/impersonate-switch` 로 `session` 쿠키를 이 탭의 회원으로 되돌린다. 탭이 보내는 모든 요청에는 헤더 `x-impersonation-member` 가 붙고, `getCurrentMember()` 는 쿠키의 회원과 다르면 로그인하지 않은 것으로 본다(다른 회원으로 OK 가 가는 사고 방지). 대행 종료는 그 회원의 보관 쿠키와 세션만 지운다. 이 방식은 대행 로그인에만 쓰고 회원의 일반 로그인은 한 브라우저에 한 회원이다.
- **사진**: 얼굴 2장 + 스타일 2~4장. 브라우저에서 긴 변 1600px JPEG 로 줄여 올리고, 서버는 매직 바이트로 형식(JPG/PNG/WEBP)과 5MB 를 다시 검사한다. 파일 위치는 `member_photos.file_key` 한 곳에만 기록한다.
- **선호 조건**: 모두 NOT NULL + DEFAULT 이다(`.kiro/steering/column-rules.md`). `pref_birth_year_min/max`(화면은 나이로 고르고 서버가 올해 기준 출생연도로 바꿔 저장, 기본 1900~2100), `pref_education/asset/income_min/max`(level 범위, 기본 전체), `pref_car_required`·`pref_home_required`(기본 false), `pref_height_min/max`(기본 100~250), `pref_drink_max`(기본 '거의 매일')는 "제한 없음"이 범위 전체 값이고, `pref_regions`·`pref_religions` 는 빈 배열이 상관없음이다. 슬라이더 양 끝값은 서버에 빈 값으로 보내고, 저장 때 그 컬럼을 INSERT 에서 빼서 DB 기본값이 들어간다. 거주지는 `region`(시·도, 선택·매칭용)과 `region_detail`(구·동, 입력·표시용)로 나눠 저장한다.
- **가입 동의**: 항목·안내문은 `src/features/auth/domain/consents.ts` 한 곳(개인정보 보호법 제15·17·22·23조 고지 항목). 필수 항목을 모두 체크해야 가입 버튼이 켜지고, 서버도 다시 확인한다. 동의 사실은 `member_consents`(항목, 안내문 버전 `CONSENT_VERSION`, 동의 시각)에 저장한다. 안내문을 고치면 버전을 올린다.
- **로그인 필요한 화면과 instant navigation**: Cache Components 에서는 layout 이 쿠키·DB 를 기다리면 페이지 이동이 멈춘다(개발 중 "uncached data during a navigation" 경고). 그래서 `(app)/layout.tsx` 는 틀만 바로 그리고, 회원 정보가 필요한 부분(헤더 회원 버튼, `AuthGuard`)만 각각 `<Suspense>` 로 감싼다. 페이지에서 회원 정보를 기다리는 부분도 **그 페이지 안에** `<Suspense>` 를 둔다(탭 이동은 transition 이라 이미 보이는 layout·`loading.tsx` 의 Suspense 는 fallback 을 다시 보여주지 않는다). 쿠키가 없으면 `src/proxy.ts` 가 먼저 `/login` 으로 보낸다. 새 로그인 화면을 추가하면 `proxy.ts` 의 `matcher` 에도 넣는다.
- **로컬 전용 더미 채우기**: `SignupForm` 의 '테스트 데이터 채우기' 버튼은 `NODE_ENV !== production` 일 때만 나온다(`signup-dummy.ts`). 번호·비밀번호는 `src/features/member/domain/dev-dummy.ts` 의 고정값(01025466499 / 1234)이고, 서버 검증도 개발 환경에서만 이 조합의 비밀번호 규칙을 건너뛴다. 같은 번호로 다시 가입하면 중복 오류가 난다.
- **계정 상태**: 가입 직후 `pending`(심사대기). 운영자가 `active` 로 바꾸는 화면은 아직 없다.
- **Cache Components**: `next.config.ts` 에 `cacheComponents` 가 켜져 있다. 세션(`cookies()`)을 읽는 컴포넌트는 `<Suspense>` 안에 두고, 클라이언트 컴포넌트 렌더링 중에 `new Date()` 같은 값을 쓰지 않는다(빌드 에러).
- **서버 액션 대신 Route Handler** 로 만들었다. 사진 업로드(multipart)와 표준 `apiRes` 응답을 같이 쓰기 위해서다.

## 관리자 (/admin)

- **테이블은 `admin_*`(마이그레이션 008, 009)이고 회원 `member_*` 와 별개다.** `admin_accounts`(계정), `admin_roles`(역할), `admin_account_roles`(계정-역할), `admin_role_pages`(역할이 허용한 항목), `admin_sessions`(세션). 저장소는 `src/features/admin/server/repository/`(types·sessions·accounts·roles, `index.ts` 에서 모두 내보낸다) 한 곳.
- **최초 최고관리자**: 마이그레이션 009 가 `devtoprod`(이름 김도한, 초기 비밀번호 1234, 역할 `superAdmin`)를 DB 에 넣는다. 로그인한 뒤 `/admin/admins` 에서 비밀번호를 바꾼다. 환경변수 계정은 없다. 5번 실패하면 10분 잠금(DB).
- **세션**: 무작위 토큰(httpOnly 쿠키 `admin_session`, 365일, 화면 활동 시 하루 한 번 연장), DB 에는 해시만 저장한다. 서명 키가 없어 위조할 수 없다.
- **권한(허용 목록)**: 항목의 목록·이름은 `src/features/admin/domain/admin-pages.ts` 가 원본이다(`GRANTABLE_PAGES`, `ADMIN_MENU`). DB 에는 역할별 허용 항목만 저장한다. 여러 역할을 가지면 합집합. 역할명이 `superAdmin` 이면 모든 항목. rotable 은 "막을 라우트" 목록(거부 목록)이지만 여기는 허용 목록이라, 새 기능은 허용하기 전까지 아무도 못 쓴다.
- **최고관리자 전용**: 관리자·권한 관리 화면(`requireAdminPage("super")`). 권한을 바꾸는 사람이 스스로 권한을 키우지 못하게 항목으로 위임하지 않는다.
- **확인 위치**: `proxy.ts` 는 쿠키가 있는지만 본다. 페이지는 데이터를 읽기 전에 `requireAdminPage()`, API 는 `guardAdmin()`(`src/features/admin/server/admin-api.ts`)을 쓴다. 판정은 `canAccess()` 한 곳. 권한이 없으면 `/admin/forbidden`(403 화면).
- **UI 는 Tabler**(디자인 기준: `docs/design/admin.md`)(`@tabler/core`, `@tabler/icons-webfont` 를 npm 으로 설치, CDN 아님). 관리자는 루트 레이아웃을 회원 사이트와 나눠(`src/app/(site)` / `src/app/admin`) Tailwind 와 Tabler 의 전역 CSS 가 섞이지 않는다. 그래서 관리자에서는 `brand-*` 같은 Tailwind 클래스를 쓰지 않고 Tabler(Bootstrap) 클래스만 쓴다. 공용 조각은 `src/shared/components/admin/{ui,AdminModal}.tsx`, 화면 틀은 `src/features/admin/components/AdminSidebar.tsx`. 왼쪽 메뉴는 `ADMIN_MENU`(`src/features/admin/domain/admin-pages.ts`).
- 화면: `/admin`(대시보드), `/admin/members`(회원 목록·상세·가입 승인), `/admin/admins`, `/admin/roles`(권한 + 항목 설정).
- 가입 심사: 승인(`status` pending/rejected → active, `approved_at`) 또는 승인 거절(pending → rejected, `reject_reason`, `rejected_at`, 마이그레이션 010). 거절된 회원은 `/reapply`(가입 폼 `SignupForm mode="reapply"` + `initial`, 계정·약관 제외)에서 기존 프로필·선호 조건·사진을 불러와(사진은 `/api/photos/[id]` 로 받아 파일로 다시 담는다) 고쳐서 다시 등록하고 `POST /api/member/reapply`(multipart)로 보낸다: 프로필은 지우고 새로 만들고(선호 조건의 기본값을 DB 가 채우게), 기존 사진 기록·파일은 모두 지우고 새 사진으로 바꾸며, rejected → pending, `reapply_message`, `reapplied_at`(마이그레이션 011). 관리자는 승인 거절 상태의 회원을 고치거나 승인할 수 없다. 거절 사유는 회원 홈에도 보인다. 관리자는 회원 프로필·선호 조건도 고쳐 저장할 수 있다(권한 항목 `members.edit`, 검증 `src/features/member/server/member-edit.ts`). 승인은 `status`·`approved_at` 만 쓴다. 선호 조건 개수(`pref_pick_limit`, 기본 1)는 회원 상세에서 따로 바꾼다(지급 폼의 "선호 조건" 탭, `POST /api/admin/members/pref-pick-limit`, 마이그레이션 052). 회원이 홈에서 선호 조건을 고르는 화면은 아직 없다.
- 관리자 비밀번호 규칙은 rotable 과 같다(8자 이상, 영문·숫자·특수문자). 비밀번호를 바꾸거나 정지하면 그 관리자의 세션을 모두 끊는다.
- 404·오류 화면: 회원 사이트 `app/(site)/{not-found,error}.tsx`, 관리자 `app/admin/{not-found,error}.tsx`, 맞는 라우트가 없는 주소는 `app/global-not-found.tsx`(`experimental.globalNotFound`), 루트 레이아웃 오류는 `app/global-error.tsx`. Next 16 의 `error.tsx` 는 `reset` 대신 `retry` 를 받는다.

## DB (rotable 과 같은 서버, 별도 스키마)

- rotable 이 쓰는 PostgreSQL 서버(Supabase)에 그대로 접속하고, 이 앱은 **`public_online` 스키마만** 쓴다. rotable 은 `public` 스키마를 쓴다.
- 접속 정보는 rotable 과 같은 이름의 `DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD` 에 `DB_SCHEMA=public_online`, `DB_SSLMODE=require` 를 더한다. `.env` 는 git 에 올리지 않는다.
- `search_path` 에는 `public_online` 만 넣고 `public` 은 넣지 않는다(`src/shared/server/prisma.ts` 의 어댑터 옵션 `schema`, `scripts/migrate.mjs`). `DB_SCHEMA=public` 은 코드가 거부한다.
- **ORM 은 Prisma 7**(`@prisma/client`, `@prisma/adapter-pg`). 클라이언트는 `src/shared/server/prisma.ts` 한 곳이고, 쿼리는 `src/features/*/server/repository.ts` 에서만 쓴다. 생성된 클라이언트는 `src/generated/prisma`(git 제외)이며 `npm install` 의 postinstall 이 `prisma generate` 로 만든다(Dockerfile 은 `prisma/` 를 `npm ci` 전에 복사한다).
- **테이블 구조의 원본은 `db/migrations` 의 SQL 이다.** `prisma/schema.prisma` 는 그것을 옮겨 둔 것이라 마이그레이션을 추가하면 함께 고친다. `prisma migrate`·`prisma db push` 는 쓰지 않는다(같은 서버의 rotable `public` 스키마와 섞일 위험, CHECK·COMMENT 를 SQL 에서만 관리). 스키마가 DB 와 맞는지는 `npm run prisma -- db pull --print` 로 비교한다(읽기 전용).
- DB 기본값이 있는 컬럼은 스키마에서 `@default(dbgenerated(...))` 로 적어, 값을 넘기지 않으면 컬럼이 INSERT 에서 빠지고 DB 기본값이 들어간다(코드에 기본값을 복사하지 않는다).
- DB 의 BIGINT id 는 Prisma 에서 `bigint` 로 나오므로 저장소 파일에서 `number` 로 바꿔 내보낸다.
- 스키마 이름에 하이픈(`public-online`)은 쓰지 않는다. 따옴표 없이는 SQL 에서 쓸 수 없어서 `public_online` 으로 했다.
- 마이그레이션 러너는 스키마가 없으면 만들고, 이력 테이블(`schema_migrations`)도 `public_online` 안에 둔다. rotable 의 `migrations` 테이블과 섞이지 않는다.
- **주의**: 로컬 개발과 Railway 운영이 같은 DB·스키마를 보면 개발 중 데이터가 운영에 섞인다. 운영을 시작하기 전에 개발용 스키마(예: `public_online_dev`)를 `DB_SCHEMA` 로 나누는 것을 권한다.

## 선호 선택·내 정보

- **선호 선택**: 회원이 가진 선호 조건 개수(저장하지 않고 `findPrefPickLimit` 이 계산: 기본 1 + `payment_purchases` 의 kind=pick 수량 합계, 최대 6. 소개권과 관계없음)만큼, 회원이 **자신이 제한을 건 선호 조건**(후보: "상관없음"이 아닌 항목) 중에서 중요한 조건을 고른다(`/picks`, `POST /api/member/pref-picks`). 항목 목록·후보 판정은 `src/features/member/domain/pref-items.ts`, 선택 결과는 `member_pref_picks`(마이그레이션 012), 완료 판정은 `src/features/member/server/member-prefs.ts` 한 곳(후보가 한도보다 적으면 후보 수만큼). 선택을 마쳐야 홈 진행 단계가 "소개"로 넘어가고, 마치기 전에는 홈·매칭 화면이 선택을 안내한다.
- **내 정보에서 고칠 수 있는 것**은 선호 조건(`/me/preferences`), 프로필 사진(`/me/photos`), 비밀번호(`/me/password`)까지다. 선호 조건을 바꿔도 이미 고른 선호 조건은 그대로 둔다. 프로필 본문은 회원이 고치지 않는다(운영진이 회원 상세에서 고친다). 승인 거절된 회원은 홈에서 다시 등록한다.
- 화면 이름은 "매칭 결과"가 아니라 **"매칭"**이다.

## 사진 저장소

- `PHOTO_STORAGE=local`: `UPLOAD_DIR` 디스크(개발). 로컬 Docker 에서는 `/app/storage/uploads` = 호스트의 `./storage/uploads`(git 제외)라 파일을 바로 열어 볼 수 있다. `PHOTO_STORAGE=s3`: S3(운영). `PHOTO_STORAGE=firebase`: Cloud Storage for Firebase(운영). 환경변수 `FIREBASE_STORAGE_BUCKET`, `FIREBASE_SERVICE_ACCOUNT`(서비스 계정 키 JSON 또는 base64), 저장 경로는 환경별로 자동이다(개발 `rotable-online/dev`, 운영 `rotable-online/prod`, `APP_ENV` 로 바꾸고 `FIREBASE_PREFIX` 로 고정 가능). 서버에서만 접근하므로 Storage 보안 규칙은 모두 거부(`allow read, write: if false`)로 둔다. 구현은 `src/features/member/server/photo-storage.ts` 한 곳.
- **`member_photos.file_key` 에는 전체 위치를 저장한다**(Firebase `gs://버킷/rotable-online/dev|prod/년/월/파일`, S3 `s3://버킷/경로`. 로컬은 상대 경로). 개발과 운영이 같은 DB 를 쓰므로 개발에서도 운영 사진을 그 위치에서 읽을 수 있다. 쓰기·삭제는 지금 환경의 버킷과 prefix 안의 파일만 하고, 다른 환경 파일은 읽기만 한다. 예전 상대 경로 값도 그대로 읽는다.
- **저장 경로**: `년도/월/휴대폰번호_사진타입_고유값.확장자`(예: `2026/12/01012345678_face_<uuid>.jpg`). 로컬은 `UPLOAD_DIR` 아래, S3 는 `S3_PREFIX` 아래에 같은 경로로 둔다. 예전에 저장한 `<uuid>.확장자` 형식도 읽을 수 있다.
- Railway 컨테이너 디스크는 배포마다 사라지므로 운영은 반드시 `s3` 로 둔다. `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET` 은 rotable 과 같은 이름이다.
- 버킷을 다른 서비스와 나눠 쓰면 파일은 `S3_PREFIX`(기본 `rotable-online/members`) 아래에만 둔다. 사진은 항상 `GET /api/photos/[id]` 로 로그인·소유자를 확인한 뒤 내려준다(버킷은 공개하지 않는다).

## Docker 개발환경

```bash
docker compose up -d --build               # app 만 뜬다. http://localhost:3100  (DB 는 .env 의 원격 DB)
docker compose exec app npm run db:migrate # public_online 스키마에 테이블 생성. DB 변경이므로 직접 실행
docker compose logs -f app
docker compose exec app npm run db:reset-members          # 회원 데이터·사진 전부 삭제(개발용). 스키마 이름을 입력해야 진행
docker compose down                        # 업로드 사진 볼륨은 유지. down -v 는 로컬 업로드 사진을 지운다
```

- 로컬 DB 컨테이너는 없다. `.env` 의 `DB_*` 는 `~/project/rotable/.env` 에서 복사한다.
- `app` 컨테이너는 소스를 바인드 마운트하고 `node_modules`·업로드 폴더는 명명 볼륨을 쓴다. 시작 시 `npm install` 을 실행한다.
- 호스트에서 직접 띄우려면 `npm run dev` (`.env` 는 Next 가 읽는다). 마이그레이션은 `npm run db:migrate`.

## Railway 배포

- `Dockerfile`(standalone 빌드, 2단계) + `railway.toml`(`/api/health` 헬스체크). 빌드에는 DB 접속 정보가 필요 없다. `.env` 는 이미지에 들어가지 않는다(`.dockerignore`).
- Railway 서비스 변수에 넣을 값: `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `DB_SCHEMA`, `DB_SSLMODE=require`, `PHOTO_STORAGE=s3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION`, `AWS_BUCKET`, (선택) `S3_PREFIX`. `PORT` 는 Railway 가 넣는다.
- 마이그레이션은 배포 때 자동 실행하지 않는다. 운영 이미지에도 `scripts/`, `db/`, `pg` 가 들어 있어서 Railway 컨테이너 셸(`railway ssh` 또는 대시보드 Shell)에서 `npm run db:migrate` 로 실행한다. (rotable 의 `artisan migrate` 와 같은 용도, 환경변수는 Railway 서비스 변수를 쓴다.) 로컬 컨테이너에서는 `docker compose exec app npm run db:migrate`.
- 도메인이 정해지면 HTTPS 에서 쿠키 `secure` 가 적용된다(`NODE_ENV=production`).

## 오류 처리와 운영진 알림(텔레그램)

- 사용자 잘못(입력·조건·권한)은 `apiFail(메시지, 4xx)` 로 돌려준다. 텔레그램으로 보내지 않는다.
- 예상하지 못한 서버 오류는 **잡지 말고 던진다**. 전역 훅(`src/instrumentation.ts` 의 `onRequestError`)이 받아 `reportError` 로 보낸다.
- 꼭 잡아서 친절한 500 안내를 돌려줘야 하면 `catch (error) { return apiServerError(error, { route, label, message }); }`(`src/shared/server/api-error.ts`) 한 줄로 쓴다. 로그·텔레그램·500 응답을 한 번에 한다.
- 화면 오류는 `error.tsx`·`global-error.tsx` 에서 `reportClientError(error)`(`src/features/system/lib/client-error.ts`). 고장이 아닌 오류(배포 직후 파일 못 불러옴·확장 프로그램·네트워크)는 `src/features/system/lib/error-filter.ts` 규칙으로 거른다.
- 예약 작업·작업 큐·처리되지 않은 비동기 오류는 이미 연결돼 있다(`system-job.ts`, `queue.ts`, `process-errors.ts`). 새 서비스마다 따로 연결하지 않는다.
- 보내는 형식·운영 전용·폭주 방지(같은 오류 10분 1회, 시간당 30건)는 `src/features/system/server/error-report.ts` 한 곳에서 정한다.

## 자동 테스트

- 도구는 Vitest. 테스트 파일은 `tests/*.test.ts` 이고, 설정은 `vitest.config.mts`(`@` 는 `src` 를 가리킨다).
- 실행: `npm test`(전체, 한 번 돌고 끝), `npm run test:watch`(고칠 때마다 다시), `npx vitest run tests/flow-matching.test.ts`(한 파일).
- **기능 테스트(`tests/flow-*.test.ts`)**: 가입 → 승인·거절 → 소개권 지급 → 운영진 소개 → 매칭 희망·패스 → 서로 매칭 희망 → 매칭권·연락처 공개 → 기한 정지·탈퇴까지 실제 DB 로 돌린다.
  회원 응답은 실제 API 코드(`app/api/member/.../respond`)를 부르고, 로그인 확인·푸시·실시간·Next 캐시만 대신한다(`tests/setup/mocks.ts`). 기한이 지난 상황은 시각을 과거로 돌려 만든다.
- **테스트 전용 스키마**: 같은 DB 서버의 `public_online_test` 만 쓴다(개발 데이터 `public_online`·rotable `public` 은 건드리지 않는다). 첫 실행에 `tests/setup/global.ts` 가 스키마를 만들고 마이그레이션을 적용하며,
  마이그레이션을 새로 추가하면 다음 실행 때 테스트 스키마에도 자동으로 적용된다. 테스트마다 회원·주문·소개를 지운다(`resetDb`). `.env` 의 DB 접속 정보가 필요하다.
- 규칙 단위 테스트(`match-ticket` · `introduction-rules` · `member-options`)는 DB 없이 기한·판정 계산만 확인한다.
