<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 프로젝트 규칙 (MUST — 작업 전에 먼저 읽기)

rotable-online 은 선호 조건 기반 소개 + 양쪽 OK + 매칭권 구매 구조의 온라인 소개팅 서비스다. 오프라인 `rotable` 과 세계관을 공유하는 별개 레포다. 규칙 원본은 `.kiro/steering/` 에 있다. 어떤 AI(Kiro·Codex·Claude·Gemini·Copilot·Cursor 등)든 같은 규칙을 따른다.
Kiro 는 자동으로 읽는다. **다른 AI 는 작업을 시작하기 전에 아래 표의 파일을 모두 직접 읽는다(MUST).** `CLAUDE.md`·`GEMINI.md`·`.github/copilot-instructions.md` 는 이 파일을 가리키기만 한다. 규칙 내용은 `.kiro/steering/` 에만 쓰고 다른 파일에 복사하지 않는다.

| 파일 | 내용 |
|---|---|
| `.kiro/steering/project-overview.md` | 프로젝트 개요, 미정 사항(DB·ORM 등), 읽어야 할 문서 목록 |
| `.kiro/steering/single-source-of-truth.md` | 데이터 단일 저장 원칙 |
| `.kiro/steering/table-naming.md` | DB 테이블 도메인 prefix 규칙 |
| `.kiro/steering/code-style.md` | `=` · `key:` · `=>` 세로 정렬. 기존 줄을 다시 맞춰 diff 를 키우지 않는다 |
| `.kiro/steering/column-rules.md` | 컬럼은 기본 NOT NULL + DEFAULT. NULL 은 사유를 COMMENT 로 남길 때만 |
| `.kiro/steering/status-label.md` | 상태 표시 통일: 회원 상태(`MEMBER_STATUS_LABEL`)와 이용권 상태(`TICKET_STATUS_LABEL`)를 따로 두고, 회원 화면과 관리자 화면이 같은 이름을 쓴다. 상태 화면을 만들거나 고치면 양쪽을 같이 확인 |
| `.kiro/steering/design.md` | UI 는 `docs/design/concept.md`(온라인 소개팅 느낌, 반응형, brand 토큰) 를 따른다 |
| `.kiro/steering/reading-scope.md` | 읽는 범위: 오프라인 rotable·참고 문서·node_modules 는 읽지 않고, 필요한 문서의 해당 절만 읽는다 |
| `.kiro/steering/verification.md` | 작업 순서(grep → 큰 UI는 구조 먼저 확인 → 한 번에 수정 → `tsc --noEmit` 한 번). 빌드·전체 린트·테스트·Docker 는 요청받을 때만. DB·의존성 변경은 승인 후 |

서비스 설명은 `docs/product/overview.md`, 개발 패턴은 `docs/dev-patterns.md` 에서 필요한 절만 읽는다(`reading-scope.md`).
전역 규칙 `~/.kiro/steering/*.md` 도 함께 따른다. 충돌하면 이 프로젝트 규칙이 우선한다.
