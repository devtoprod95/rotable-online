# rotable-online

온라인 소개팅 서비스. 회원이 정한 선호 조건에 따라 이성 n명을 소개하고, 양쪽이 OK 하면 매칭권을 구매(계좌이체)해 만남으로 잇는다. 오프라인 로테이션 소개팅 [rotable](../rotable)과 세계관을 공유하며 별개 레포다. 자세한 설명은 `docs/product/overview.md`.

- Next.js 16 (App Router), React 19, Tailwind CSS 4, TypeScript
- 백엔드는 Next.js 안에서 구현 (Route Handler / Server Action)
- PWA 고려, 모바일 우선
- rotable 과 같은 PostgreSQL 서버의 `public_online` 스키마(Prisma ORM, SQL 마이그레이션)
- Docker Compose 개발환경, Railway 배포(`Dockerfile`)
- 푸시·자동 소개는 미정

**다음 개발 작업** — [시스템 보완 과제 1~4순위](docs/system-improvements.md)에서 현재 문제, 수정할 코드, 완료 기준을 확인한다. 첫 번째 과제는 DB 연결 한도 초과 재발 방지다.

## 실행 (Docker)

`.env.example` 을 `.env` 로 복사하고 `DB_*` 는 `~/project/rotable/.env` 값을 옮긴다.

```bash
docker compose up -d --build               # http://localhost:3100
docker compose exec app npm run db:migrate # 최초 1회
```

호스트에서 직접 띄우는 방법, 포트 변경은 `docs/dev-patterns.md` 의 "Docker 개발환경" 참고.

## 문서

| 문서 | 내용 |
|---|---|
| `docs/product/overview.md` | 서비스 개념, 핵심 흐름, 미정 사항 |
| `docs/domain/models.md` | 오프라인 도메인 모델 참고 자료 |
| `docs/domain/rules.md` | 오프라인 상태 전이·로테이션·투표 규칙 |
| `docs/dev-patterns.md` | 개발 패턴, 디렉터리·레이어 규칙 |
| `.kiro/steering/` | AI CLI 가 자동으로 읽는 프로젝트 규칙 |
