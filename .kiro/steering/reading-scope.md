---
inclusion: always
---

# 읽는 범위 (속도 우선)

작업에 필요한 파일만 읽는다. 아래 규칙은 다른 문서의 "작업 전에 읽기" 안내보다 우선한다.

## 읽지 않는다

- 오프라인 `~/project/rotable` 레포(코드·README·모델). 사용자가 직접 요청할 때만 읽는다.
- `docs/domain/models.md`, `docs/domain/rules.md` (오프라인 참고 자료).
- `node_modules/next/dist/docs/` 를 미리 훑어보기. 처음 쓰는 Next 16 API 나 에러가 났을 때만 해당 문서 하나를 찾아 읽는다.
- `node_modules` 의 다른 패키지 소스, `src/generated/`, `.next/`, `storage/`, lock 파일.
- 바꿀 파일과 관계없는 화면·API 를 "참고용"으로 여러 개 열어 보기.

## 필요할 때만 그 부분만 읽는다

| 작업 | 읽을 것 |
|---|---|
| 서비스 흐름·정책이 애매할 때 | `docs/product/overview.md` 의 해당 절 |
| 소개 로직 | `docs/product/introduction-logic.md` |
| 레이어·디렉터리·Next 16 패턴이 애매할 때 | `docs/dev-patterns.md` 의 해당 절 |
| 회원 화면 UI | `docs/design/concept.md` 의 해당 절 |
| 관리자 UI | `docs/design/admin.md` 의 해당 절 |
| DB 변경 | `db/migrations` 최신 파일 몇 개, `prisma/schema.prisma` 의 해당 model |

- 긴 문서는 전체를 읽지 않고 `grep` 으로 절을 찾아 그 범위만 읽는다.
- 코드는 고칠 파일과 그 파일이 직접 import 하는 것까지만 읽는다. 기존 패턴은 비슷한 파일 하나만 보고 따른다.
- 이미 이번 대화에서 읽은 파일은 바뀌지 않았으면 다시 읽지 않는다.
