---
inclusion: always
---

# 디자인 규칙

- UI(화면·컴포넌트·스타일)를 만들거나 고칠 때 먼저 `docs/design/concept.md` 를 읽고 따른다.
- 핵심: **온라인 소개팅 앱 느낌**(핑크 젤리 로고 `public/rotable-logo.png` 기준, 둥글고 따뜻하게), **모바일 우선 반응형**, 라이트 고정(`dark:` 금지), 색은 `brand-*` 토큰만.
- 공용 스타일은 `form-ui.tsx`, `Brand.tsx`, `AuthShell.tsx` 에서만 정의한다.
- 알림·확인은 브라우저 `alert()`/`confirm()` 대신 항상 `src/shared/components/ui/Modal.tsx` 의 `AlertModal`/`ConfirmModal` 을 쓴다(rotable 과 같은 모달).
- **모든 문구·UI 는 진정성 → 설렘 → 안정감 순서로 점검한다.** 온라인이라 가볍게 보이지 않게, 운영진이 직접 소개하는 진지한 만남이라는 인상을 준다. 상세 기준과 좋은/나쁜 예는 `docs/design/concept.md` 의 "0. 서비스 톤".

- **목록 UI 는 기본적으로 정렬 조건(기본값 최신순)을 넣고, 날짜는 시각까지 보여 준다**(`formatDateTime()`). 자세한 규칙은 `docs/design/admin.md` 의 "목록 공통".
- **모든 UI 작업(회원·관리자)은 모바일(폭 375px)과 데스크톱을 같이 설계한다(MUST).** 코드를 쓰기 전에 모바일에서 한 줄에 무엇이 들어가고 무엇을 아래로 내릴지 정하고, 보고할 때 모바일 배치를 한 줄로 적는다. 버튼·스위치는 모바일에서 40px 이상, 긴 설명은 모바일에서 전체 폭을 쓴다.
- **관리자(`/admin`) UI 는 `docs/design/admin.md` 를 따른다.** Tabler 클래스만 쓰고(Tailwind·`brand-*` 금지), 색·글씨 크기는 `src/app/admin/admin.css` 의 `--adm-*` 변수에서만 정한다. 공용 조각은 `src/shared/components/admin/`.
