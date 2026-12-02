---
inclusion: always
---

# 디자인 규칙

- UI(화면·컴포넌트·스타일)를 만들거나 고칠 때 먼저 `docs/design/concept.md` 를 읽고 따른다.
- 핵심: **온라인 소개팅 앱 느낌**(핑크 젤리 로고 `public/rotable-logo.png` 기준, 둥글고 따뜻하게), **모바일 우선 반응형**, 라이트 고정(`dark:` 금지), 색은 `brand-*` 토큰만.
- 공용 스타일은 `form-ui.tsx`, `Brand.tsx`, `AuthShell.tsx` 에서만 정의한다.
