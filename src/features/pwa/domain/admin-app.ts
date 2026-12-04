import { IOS_INSTALL_STEPS } from "@/features/push/domain/push";

/** 관리자 앱(PWA) 이름. 설치 정보(src/app/admin-app.webmanifest/route.ts)·관리자 레이아웃·설치 안내가 같이 쓴다. */
export const ADMIN_APP_NAME = "Rotable(On) Admin";

/** 관리자 앱 설치·알림 안내 화면 주소. */
export const ADMIN_APP_SETUP_PATH = "/admin/app-setup";

/** 설치한 뒤 알림을 켜는 순서(모든 기기 공통). */
const AFTER_INSTALL = [
  `홈 화면(또는 바탕화면)에 생긴 ${ADMIN_APP_NAME} 아이콘(로고 아래 ADMIN)으로 열어 주세요. 앞으로도 이 아이콘으로 열어 주세요.`,
  "관리자로 로그인한 뒤, 왼쪽 메뉴 맨 아래(모바일은 ☰ 메뉴 맨 아래)의 [알림 켜기]를 누르고 알림을 [허용]해 주세요.",
  "테스트 알림이 오면 끝이에요. 버튼이 [알림 켜짐]으로 바뀌어요.",
] as const;

/** 기기·브라우저별 설치 순서. 아이폰의 홈 화면 추가 순서는 회원 앱과 같다(IOS_INSTALL_STEPS). */
export const ADMIN_INSTALL_GUIDES = [
  {
    id:      "android",
    icon:    "brand-android",
    device:  "안드로이드 — 크롬 · 삼성 인터넷",
    summary: "설치 버튼이 뜨면 한 번에 끝나요. 안 뜨면 브라우저 메뉴에서 설치해요.",
    steps:   [
      "크롬(또는 삼성 인터넷)으로 관리자 화면을 열어 주세요.",
      "이 화면 위쪽의 [앱 설치하기]를 누르거나, 브라우저 메뉴(⋮)에서 [앱 설치] 또는 [홈 화면에 추가]를 눌러 주세요.",
      ...AFTER_INSTALL,
    ],
  },
  {
    id:      "ios-safari",
    icon:    "brand-apple",
    device:  "아이폰 · 아이패드 — 사파리",
    summary: "iOS 16.4 이상에서, 홈 화면에 추가한 앱으로 열어야 알림을 받을 수 있어요.",
    steps:   [...IOS_INSTALL_STEPS.safari.map((step) => step.replace("이 사이트를", "관리자 화면(/admin)을")), ...AFTER_INSTALL],
  },
  {
    id:      "ios-chrome",
    icon:    "brand-chrome",
    device:  "아이폰 · 아이패드 — 크롬",
    summary: "크롬에서도 홈 화면에 추가할 수 있어요. 크롬 탭에서는 알림을 받을 수 없어요.",
    steps:   [...IOS_INSTALL_STEPS.chrome.map((step) => step.replace("이 사이트를", "관리자 화면(/admin)을")), ...AFTER_INSTALL],
  },
  {
    id:      "pc",
    icon:    "device-desktop",
    device:  "PC — 크롬 · 엣지",
    summary: "주소창 오른쪽의 설치 아이콘으로 바탕화면 앱처럼 쓸 수 있어요. 설치하지 않아도 알림은 받을 수 있어요.",
    steps:   [
      "크롬(또는 엣지)으로 관리자 화면을 열어 주세요.",
      "주소창 오른쪽의 설치 아이콘(모니터에 ↓)을 누르거나, 이 화면의 [앱 설치하기]를 눌러 주세요.",
      ...AFTER_INSTALL,
    ],
  },
] as const;

/** 알림이 오지 않을 때 확인할 것. */
export const ADMIN_PUSH_TROUBLESHOOT = [
  "회원 앱(Rotable Online)과 관리자 앱은 따로예요. 관리자 알림은 관리자 앱에서 켜야 와요.",
  "휴대폰 설정 → 알림 → Rotable(On) Admin(안드로이드는 크롬)의 알림이 켜져 있는지 확인해 주세요.",
  "[알림 차단됨]이 보이면 브라우저·휴대폰 설정에서 이 사이트의 알림을 허용한 뒤 다시 눌러 주세요.",
  "그래도 안 되면 [알림 켜짐]을 눌러 껐다가 다시 켜 주세요. 테스트 알림이 다시 와요.",
] as const;
