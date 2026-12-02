# 개발 패턴 (rotable-online)

rotable(Laravel)의 패턴을 Next.js 16 App Router 로 옮긴 기준이다. 코드를 쓰기 전에 `node_modules/next/dist/docs/` 의 해당 가이드를 먼저 읽는다(Next 16 은 기존 지식과 다르다. 예: `middleware` → `proxy`).

## rotable → rotable-online 대응표

| rotable (Laravel) | rotable-online (Next.js) |
|---|---|
| `routes/web.php` (회원) / `routes/admin.php` | `src/app/(member)/…` / `src/app/admin/…` 페이지 + `src/app/api/**/route.ts` |
| Controller (검증·응답 변환만) | Route Handler / Server Action (얇게 유지) |
| FormRequest (`ApiFormRequest`) | `src/server/validators/*` 직접 작성한 검증 함수, 실패 시 400 + 필드별 `data.errors` |
| `app/Services/Rotation/*` (도메인 로직 집중) | `src/server/services/*` |
| Eloquent Model (`$table` 명시) | `src/server/repositories/*` (`pg` + 파라미터 SQL, ORM 없음) + `src/domain/*` 상수·타입 |
| Model 상수·스코프·판정 메서드 | `src/domain/*` 순수 함수·상수 |
| `apiRes()` / `helpersSuccessMessage()` | `src/lib/api-response.ts` |
| Events + Echo (Reverb) | 실시간 수단 **미정** |
| `auth:web` 가드 / 관리자 가드 | `getCurrentMember()` (`src/server/services/session.ts`). 인증이 필요한 곳은 이 함수만 쓴다 |
| Blade + Tabler (관리자) / React + Inertia (회원) | React Server Components 우선, 상호작용만 Client Component |

## 디렉터리 규칙

```
src/
├── app/            # 라우트만. 비즈니스 로직을 두지 않는다
├── domain/         # 순수 TS. 상수·타입·판정 규칙. 프레임워크/DB 의존 금지
├── server/         # 서버 전용 (services, repositories). 'server-only' 로 보호
└── lib/            # 공용 유틸 (api-response 등)
```

- 새 최상위 폴더는 승인 없이 만들지 않는다.
- 의존성 추가는 승인 후에만 한다.
- import 는 `@/*` (= `src/*`) 별칭을 쓴다.

## 레이어 규칙

1. **Route Handler / Server Action**: 입력 검증 → 서비스 호출 → `apiRes` 로 응답 변환. 도메인 로직을 넣지 않는다.
2. **Service**: 상태 전이·투표·로테이션 같은 도메인 로직. 여러 저장소를 조합한다.
3. **Domain**: 같은 판정 규칙은 여기 한 곳에만 둔다(`isMatchSelectable`, `seatedTableNoFor` 등). 화면·서비스에서 조건식을 복사하지 않는다.
4. **Repository**: DB 접근과 `snake_case ↔ camelCase` 매핑만 담당한다. 테이블명은 저장소 한 곳에서만 선언한다.

## Next.js 16 규칙

- 서버/클라이언트: 기본은 Server Component. `'use client'` 는 상호작용이 필요한 말단 컴포넌트에만 붙인다.
- 라우트 타입은 전역 `LayoutProps<'/...'>`, `PageProps<'/...'>` 헬퍼를 쓴다(`src/app/layout.tsx` 참고).
- Route Handler 의 `GET` 은 기본 캐시되지 않는다. 캐시가 필요하면 `use cache` 를 별도 함수로 뺀다.
- 인증·인가는 `proxy.ts` 에서 1차 차단하되, 데이터 접근 지점(서비스/저장소)에서도 반드시 다시 확인한다. 관련 가이드: `01-app/02-guides/authentication.md`, `data-security.md`.
- 환경변수 규칙: `01-app/02-guides/environment-variables.md`. 비밀 값은 코드에 쓰지 않는다.

## 응답 형식

`src/lib/api-response.ts` 의 `apiRes()` 로 표준화한다. 성공/실패 모두 `{ success, message, data }` 형태이고 HTTP 상태코드를 함께 보낸다.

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
| 화면 | `src/app/(app)/{home,matches,inquiry,me}`(로그인 필요, 레이아웃에서 인증), `src/app/login`, `src/app/signup`, `src/components/{LoginForm,SignupForm,PhotoPicker,RangeSlider,MultiChips,PhoneInput,BackButton}.tsx` |
| API | `POST /api/auth/signup`(multipart), `POST /api/auth/login`(JSON), `POST /api/auth/logout`, `GET /api/photos/[id]`(본인 사진만) |
| 선택지·제한값 | `src/domain/member-options.ts` — 폼과 서버 검증이 같은 정의를 쓴다 |
| 휴대폰 번호 정규화 | `src/domain/phone.ts` — 가입·로그인이 같은 규칙 |
| 서비스 | `src/server/services/auth.ts`(가입·로그인), `session.ts`(세션 쿠키) |
| 저장소 | `src/server/repositories/member.ts` — `member_accounts`, `member_profiles`, `member_photos`, `member_sessions` |
| 스키마 | `db/migrations/001_member_init.sql` (되돌리기: `db/down/001_member_init.sql`) |

- **비밀번호**: Node `scrypt` 해시. rotable 의 평문 4자리와 다르게 8자 이상, 영문+숫자. 5회 연속 실패 시 10분 잠금.
- **세션**: 랜덤 토큰을 httpOnly 쿠키로 보내고 DB 에는 SHA-256 해시만 저장(30일). 로그인 여부는 쿠키가 아니라 DB 로 확인한다.
- **사진**: 얼굴 2장 + 스타일 2~4장. 브라우저에서 긴 변 1600px JPEG 로 줄여 올리고, 서버는 매직 바이트로 형식(JPG/PNG/WEBP)과 5MB 를 다시 검사한다. 파일 위치는 `member_photos.file_key` 한 곳에만 기록한다.
- **선호 조건**: 모두 NOT NULL + DEFAULT 이다(`.kiro/steering/column-rules.md`). `pref_birth_year_min/max`(화면은 나이로 고르고 서버가 올해 기준 출생연도로 바꿔 저장, 기본 1900~2100), `pref_education/asset/income_min/max`(level 범위, 기본 전체), `pref_car_required`·`pref_home_required`(기본 false), `pref_height_min/max`(기본 100~250), `pref_drink_max`(기본 '거의 매일')는 "제한 없음"이 범위 전체 값이고, `pref_regions`·`pref_religions` 는 빈 배열이 상관없음이다. 슬라이더 양 끝값은 서버에 빈 값으로 보내고, 저장 때 그 컬럼을 INSERT 에서 빼서 DB 기본값이 들어간다. 거주지는 `region`(시·도, 선택·매칭용)과 `region_detail`(구·동, 입력·표시용)로 나눠 저장한다.
- **가입 동의**: 항목·안내문은 `src/domain/consents.ts` 한 곳(개인정보 보호법 제15·17·22·23조 고지 항목). 필수 항목을 모두 체크해야 가입 버튼이 켜지고, 서버도 다시 확인한다. 동의 사실은 `member_consents`(항목, 안내문 버전 `CONSENT_VERSION`, 동의 시각)에 저장한다. 안내문을 고치면 버전을 올린다.
- **로그인 필요한 화면과 instant navigation**: Cache Components 에서는 layout 이 쿠키·DB 를 기다리면 페이지 이동이 멈춘다(개발 중 "uncached data during a navigation" 경고). 그래서 `(app)/layout.tsx` 는 틀만 바로 그리고, 회원 정보가 필요한 부분(헤더 회원 버튼, `AuthGuard`)만 각각 `<Suspense>` 로 감싼다. 페이지에서 회원 정보를 기다리는 부분도 **그 페이지 안에** `<Suspense>` 를 둔다(탭 이동은 transition 이라 이미 보이는 layout·`loading.tsx` 의 Suspense 는 fallback 을 다시 보여주지 않는다). 쿠키가 없으면 `src/proxy.ts` 가 먼저 `/login` 으로 보낸다. 새 로그인 화면을 추가하면 `proxy.ts` 의 `matcher` 에도 넣는다.
- **로컬 전용 더미 채우기**: `SignupForm` 의 '테스트 데이터 채우기' 버튼은 `NODE_ENV !== production` 일 때만 나온다(`signup-dummy.ts`). 번호·비밀번호는 `src/domain/dev-dummy.ts` 의 고정값(01025466499 / 1234)이고, 서버 검증도 개발 환경에서만 이 조합의 비밀번호 규칙을 건너뛴다. 같은 번호로 다시 가입하면 중복 오류가 난다.
- **계정 상태**: 가입 직후 `pending`(심사대기). 운영자가 `active` 로 바꾸는 화면은 아직 없다.
- **Cache Components**: `next.config.ts` 에 `cacheComponents` 가 켜져 있다. 세션(`cookies()`)을 읽는 컴포넌트는 `<Suspense>` 안에 두고, 클라이언트 컴포넌트 렌더링 중에 `new Date()` 같은 값을 쓰지 않는다(빌드 에러).
- **서버 액션 대신 Route Handler** 로 만들었다. 사진 업로드(multipart)와 표준 `apiRes` 응답을 같이 쓰기 위해서다.

## DB (rotable 과 같은 서버, 별도 스키마)

- rotable 이 쓰는 PostgreSQL 서버(Supabase)에 그대로 접속하고, 이 앱은 **`public_online` 스키마만** 쓴다. rotable 은 `public` 스키마를 쓴다.
- 접속 정보는 rotable 과 같은 이름의 `DB_HOST/DB_PORT/DB_DATABASE/DB_USERNAME/DB_PASSWORD` 에 `DB_SCHEMA=public_online`, `DB_SSLMODE=require` 를 더한다. `.env` 는 git 에 올리지 않는다.
- `search_path` 에는 `public_online` 만 넣고 `public` 은 넣지 않는다(`src/server/db.ts`, `scripts/migrate.mjs`). `DB_SCHEMA=public` 은 코드가 거부한다.
- 스키마 이름에 하이픈(`public-online`)은 쓰지 않는다. 따옴표 없이는 SQL 에서 쓸 수 없어서 `public_online` 으로 했다.
- 마이그레이션 러너는 스키마가 없으면 만들고, 이력 테이블(`schema_migrations`)도 `public_online` 안에 둔다. rotable 의 `migrations` 테이블과 섞이지 않는다.
- **주의**: 로컬 개발과 Railway 운영이 같은 DB·스키마를 보면 개발 중 데이터가 운영에 섞인다. 운영을 시작하기 전에 개발용 스키마(예: `public_online_dev`)를 `DB_SCHEMA` 로 나누는 것을 권한다.

## 사진 저장소

- `PHOTO_STORAGE=local`: `UPLOAD_DIR` 디스크(개발). 로컬 Docker 에서는 `/app/storage/uploads` = 호스트의 `./storage/uploads`(git 제외)라 파일을 바로 열어 볼 수 있다. `PHOTO_STORAGE=s3`: S3(운영). 구현은 `src/server/storage/photo-storage.ts` 한 곳.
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
