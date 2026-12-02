---
inclusion: always
---

# rotable-online 개요

- 온라인 소개팅 서비스. 회원 정보와 선호 조건으로 이성 n명을 소개하고, 양쪽이 OK 하면 매칭권을 구매(계좌이체)해 만남으로 잇는다. 틴더 같은 앱형이지만 오프라인 rotable 의 세계관을 공유해 진정성·안정성을 높인다.
- 오프라인 `~/project/rotable`(Laravel)과 **별개 레포**. 코드·DB 는 공유하지 않는다.
- Next.js 16 (App Router) + React 19 + Tailwind 4 + TypeScript. 백엔드는 Next 안에서 직접 만든다. **PWA 고려**, 모바일 우선.
- 로테이션 좌석·턴·현장 체크인은 오프라인 개념이라 온라인에 그대로 쓰지 않을 가능성이 높다.
- 서비스 톤: **진정성 · 설렘 · 안정감**. 가벼운 데이팅 앱이 아니라 운영진이 직접 소개하는 진지한 만남으로 보이게 한다(`docs/design/concept.md` 0장).
- 결정됨: DB 는 rotable 과 같은 PostgreSQL 서버(Supabase)의 **`public_online` 스키마**(rotable 은 `public`)를 **Prisma ORM**(`@prisma/adapter-pg`)으로 쓴다(2026-12-02 결정). 테이블 구조의 원본은 SQL 마이그레이션 `db/migrations` 이고 `prisma/schema.prisma` 는 그것을 옮긴 것이다(`prisma migrate`·`db push` 는 쓰지 않는다). 사진은 개발 `local` / 운영 `s3`. 개발은 Docker Compose, 배포는 Railway(`Dockerfile`, `railway.toml`). 소개는 초기에 운영자가 수동으로 한다.
- **`public` 스키마(rotable)의 테이블을 읽거나 쓰지 않는다.** 마이그레이션·SQL 은 `public_online` 안에서만 실행한다.
- 푸시/실시간 수단·자동 소개 알고리즘·매칭권 상세는 **미정**이다. 임의로 고르거나 의존성을 추가하지 말고 사용자에게 먼저 묻는다. `overview.md` 의 **[가정]** 표시 항목도 확인 전에는 구현하지 않는다.

## 작업 전에 읽을 문서

| 문서 | 내용 |
|---|---|
| `docs/product/overview.md` | **서비스 개념, 핵심 흐름, 확정/가정 구분, 미정 질문 (가장 먼저 읽기)** |
| `docs/domain/models.md` | 오프라인 도메인 모델 참고 자료 (재사용/변형/미정 구분) |
| `docs/domain/rules.md` | 오프라인 상태 전이·로테이션·투표 규칙, 단일 저장소 목록 |
| `docs/dev-patterns.md` | rotable → Next.js 대응표, 디렉터리·레이어 규칙, Next 16 주의점, 가입·로그인 구현, Docker 개발환경 |

- Next.js 코드를 쓰기 전에 `node_modules/next/dist/docs/` 의 관련 가이드를 읽는다.
- 원본 참고: `~/project/rotable/app/Models`, `app/Services/Rotation`, `README.md`.
