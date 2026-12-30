import { MATCH_TAB_PATH } from "@/features/introduction/domain/match-tabs";

/**
 * 웹 푸시 알림 종류와 문구. 단일 저장소.
 * 잠금 화면에 그대로 보이므로 상대 이름·사진 같은 개인정보는 넣지 않는다. 누르면 url 로 연다.
 * 보내는 곳: 화면 실시간 갱신(publishToMember)과 같은 자리에서 sendPushToMember(회원, 종류)를 부른다.
 */
export const PUSH_KIND = {
  INTRODUCTION:    "introduction",    // 운영진이 새로운 소개를 보냄
  CHOSEN_ME:       "chosen_me",       // 상대가 나에게 매칭 희망을 보냄
  MUTUAL:          "mutual",          // 서로 매칭 희망이 됨
  PLAN_CONFIRMED:  "plan_confirmed",  // 소개권 결제 확인
  MATCH_CONFIRMED: "match_confirmed", // 매칭권 결제 확인(상대는 아직)
  CONTACT_OPEN:    "contact_open",    // 두 분 모두 매칭권 결제 → 연락처 공개
  REFUNDED:        "refunded",        // 매칭권 환불 완료
  APPROVED:        "approved",        // 가입 승인
  REJECTED:        "rejected",        // 가입 거절
  DEADLINE_SOON:   "deadline_soon",   // 매칭권 결제 기한 하루 전
  NO_REPLY_SOON:   "no_reply_soon",   // 매칭 희망에 답할 기한 하루 전(받은 쪽)
  PREF_SOON:       "pref_soon",       // 선호 조건 저장 기한 하루 전
  PASS:            "pass",           // 매칭 희망에 대한 패스. 회원에게 처리 방식은 알리지 않는다.
  SUSPENDED:       "suspended",       // 이용 정지(예약 작업·운영진)
  TEST:            "test",            // 관리자가 회원 상세에서 보내는 테스트 알림
  ADMIN_MESSAGE:   "admin_message",   // 최고관리자가 직접 쓴 메시지(제목·내용·이동 화면은 보낼 때 정한다). 30일 뒤 지운다
} as const;

export type PushKind = (typeof PUSH_KIND)[keyof typeof PUSH_KIND];

export interface PushMessage {
  title: string;
  body:  string;
  url:   string;
}

export const PUSH_MESSAGE: Record<PushKind, PushMessage> = {
  [PUSH_KIND.INTRODUCTION]:    { title: "💌 새로운 소개가 도착했어요",        body: "운영진이 고른 분의 프로필을 확인해 보세요.",                     url: MATCH_TAB_PATH.RECEIVED },
  [PUSH_KIND.CHOSEN_ME]:       { title: "💗 나를 선택한 분이 있어요",          body: "나에게 매칭 희망을 보낸 분이 있어요. 프로필을 확인해 보세요.",  url: MATCH_TAB_PATH.CHOSEN },
  [PUSH_KIND.MUTUAL]:          { title: "💞 서로 매칭 희망이 되었어요",        body: "매칭권을 구매하면 서로의 연락처가 공개돼요.",                   url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.PLAN_CONFIRMED]:  { title: "소개권이 도착했어요",                 body: "이제 운영진이 직접 고른 분을 소개해 드릴게요.",                 url: "/home" },
  [PUSH_KIND.MATCH_CONFIRMED]: { title: "매칭권 결제가 확인되었어요",          body: "상대도 매칭권을 구매하면 서로의 연락처가 공개돼요.",            url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.CONTACT_OPEN]:    { title: "📞 상대의 연락처가 공개되었어요",     body: "두 분 모두 매칭권을 구매했어요. 먼저 연락해 보세요.",           url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.REFUNDED]:        { title: "매칭권 환불이 처리되었어요",          body: "환불 내용을 확인해 주세요.",                                    url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.APPROVED]:        { title: "🎉 가입이 승인되었어요",              body: "소개권을 받으면 운영진이 소개를 시작해요.",                   url: "/home" },
  [PUSH_KIND.REJECTED]:        { title: "가입 심사 결과가 나왔어요",           body: "홈에서 심사 결과와 안내를 확인해 주세요.",                      url: "/home" },
  [PUSH_KIND.SUSPENDED]:       { title: "이용이 정지되었어요",                 body: "로그인하면 정지 사유를 확인하고 문의할 수 있어요.",               url: "/login" },
  [PUSH_KIND.ADMIN_MESSAGE]:   { title: "📢 운영진 안내",                    body: "",                                                              url: "/home" },
  [PUSH_KIND.TEST]:            { title: "🔔 테스트 알림이에요",               body: "운영진이 알림이 잘 도착하는지 확인하고 있어요.",                url: "/home" },
  [PUSH_KIND.NO_REPLY_SOON]:   { title: "⏰ 내일까지 답해 주세요",             body: "받은 소개나 나를 선택한 분에게 매칭 희망이나 패스로 답하지 않으면 이용이 정지돼요.", url: MATCH_TAB_PATH.RECEIVED },
  [PUSH_KIND.PREF_SOON]:       { title: "⏰ 내일까지 선호 조건을 저장해 주세요", body: "기한이 지나면 이용이 정지돼요. 고르지 않고 저장해도 돼요.",         url: "/me/preferences" },
  [PUSH_KIND.PASS]:            { title: "보낸 매칭 희망이 패스됐어요",        body: "아쉽게도 이번에는 인연이 닿지 않았어요.",                            url: MATCH_TAB_PATH.MINE },
  [PUSH_KIND.DEADLINE_SOON]:   { title: "⏰ 내일까지 매칭권을 구매해 주세요",  body: "기한이 지나면 이용이 정지돼요. 서로 매칭 희망 탭에서 구매할 수 있어요.", url: MATCH_TAB_PATH.MUTUAL },
};

/** 앱 설치·알림 자세한 안내 화면. 홈 카드와 내 정보가 이리로 보낸다. */
export const APP_SETUP_PATH = "/me/notifications";

/** 관리자 테스트 알림에서 고를 수 있는 이동 화면(이 목록 밖의 주소는 서버가 거절한다). */
export const PUSH_TEST_TARGETS = [
  { path: "/home",                 label: "홈" },
  { path: MATCH_TAB_PATH.MUTUAL,   label: "서로 매칭 희망" },
  { path: MATCH_TAB_PATH.RECEIVED, label: "받은 소개" },
  { path: MATCH_TAB_PATH.CHOSEN,   label: "나를 선택한 분" },
  { path: MATCH_TAB_PATH.MINE,     label: "내가 선택한 분" },
  { path: "/tickets",              label: "주문(소개권)" },
  { path: "/me",                   label: "내 정보" },
  { path: "/me/notifications",     label: "홈 화면 추가 · 알림 설정" },
] as const;

/** 테스트 알림 본문. 누르면 어느 화면으로 가는지 알려 준다. */
export const pushTestBody = (label: string): string => `운영진이 알림을 확인하고 있어요. 누르면 [${label}] 화면으로 이동해요.`;

/** 회원 화면이 구독·해제할 때 쓰는 주소. */
export const PUSH_API_URL = "/api/member/push";

/**
 * 아이폰·아이패드에서 홈 화면에 추가하는 순서(브라우저별). 앱 설치 안내와 "알림을 받으려면"이 같이 쓴다.
 * 최신 iOS 화면 기준: 사파리는 주소창 왼쪽 버튼 → 공유, 크롬은 주소창 옆 공유 버튼이고, 둘 다 [더 보기] 안에 [홈 화면에 추가]가 있다.
 */
export const IOS_INSTALL_STEPS = {
  safari: [
    "아이폰 [설정] → [일반] → [정보]에서 iOS 버전이 16.4 이상인지 확인해 주세요.",
    "사파리로 이 사이트를 열고, 주소창 왼쪽의 버튼(⋯)을 눌러 주세요.",
    "열린 메뉴에서 [공유]를 눌러 주세요.",
    "공유 창에서 [더 보기]를 눌러 주세요.",
    "목록에서 [홈 화면에 추가]를 누르고, 오른쪽 위 [추가]를 눌러 주세요.",
  ],
  chrome: [
    "아이폰 [설정] → [일반] → [정보]에서 iOS 버전이 16.4 이상인지 확인해 주세요.",
    "크롬으로 이 사이트를 열고, 주소창 옆의 공유 버튼을 눌러 주세요.",
    "공유 창에서 [더 보기]를 눌러 주세요.",
    "목록에서 [홈 화면에 추가]를 누르고, 오른쪽 위 [추가]를 눌러 주세요.",
  ],
} as const;

/** 아이폰에서 홈 화면에 추가한 뒤 알림을 켜는 순서(사파리·크롬 공통). */
const IOS_AFTER_INSTALL_STEPS = [
  "홈 화면에 생긴 Rotable Online 아이콘을 눌러 앱으로 열어 주세요. 앞으로도 꼭 이 아이콘으로 열어 주세요.",
  "앱에서 로그인한 뒤 [내 정보] → [홈 화면 추가 · 알림 설정] → [🔔 알림 받기]를 누르고, \"알림을 보내도록 허용\" 창에서 [허용]을 눌러 주세요.",
  "그래도 알림이 오지 않으면 아이폰 [설정] → [알림] → [Rotable Online] → [알림 허용]이 켜져 있는지 확인해 주세요.",
] as const;

/**
 * 알림을 받을 수 있는 조건과 켜는 방법(기기별 순서). 홈의 짧은 카드는 이 화면으로 보내고, 앱 설치 · 알림 설정 화면이 펼쳐서 보여 준다.
 * 기준: 웹 푸시는 iOS 16.4 이상에서 홈 화면에 추가한 웹 앱만 지원한다(사파리·크롬·엣지 모두 홈 화면에 추가할 수 있다). 안드로이드·PC 는 브라우저에서 바로 받을 수 있다.
 */
/** 앱 설치 안내가 OS 별 순서로 이동할 때 쓰는 위치(PushConditions 의 id). 아이폰은 첫 항목(사파리)으로 간다. */
export const PUSH_CONDITION_ANCHOR = { ios: "push-ios-safari", android: "push-android" } as const;

export const PUSH_CONDITIONS: { id: string; device: string; summary: string; steps: readonly string[] }[] = [
  {
    id:      PUSH_CONDITION_ANCHOR.android,
    device:  "안드로이드 (크롬)",
    summary: "홈 화면에 추가하지 않아도 크롬에서 바로 받을 수 있어요.",
    steps: [
      "이 화면 위쪽의 [🔔 알림 받기] 버튼을 눌러 주세요.",
      "화면 위에 \"알림을 보내도록 허용하시겠습니까?\" 창이 뜨면 [허용]을 눌러 주세요.",
      "창이 뜨지 않거나 예전에 차단했다면: 주소창 왼쪽의 아이콘(자물쇠 또는 조절 아이콘) → [권한] → [알림]을 켜고 다시 [알림 받기]를 눌러 주세요.",
      "그래도 오지 않으면 휴대폰 [설정] → [애플리케이션] → [Chrome](홈 화면에 추가했다면 [Rotable Online]) → [알림]을 허용으로 바꿔 주세요.",
    ],
  },
  {
    id:      PUSH_CONDITION_ANCHOR.ios,
    device:  "아이폰 · 아이패드 — 사파리",
    summary: "iOS 16.4 이상에서, 홈 화면에 추가한 앱 아이콘으로 열어야만 알림을 받을 수 있어요. 사파리 화면(탭)에서는 받을 수 없어요.",
    steps: [...IOS_INSTALL_STEPS.safari, ...IOS_AFTER_INSTALL_STEPS],
  },
  {
    id:      "push-ios-chrome",
    device:  "아이폰 · 아이패드 — 크롬",
    summary: "크롬에서도 홈 화면에 추가할 수 있어요. 추가한 앱 아이콘으로 열어야만 알림을 받을 수 있고, 크롬 화면(탭)에서는 받을 수 없어요.",
    steps: [...IOS_INSTALL_STEPS.chrome, ...IOS_AFTER_INSTALL_STEPS],
  },
  {
    id:      "push-common",
    device:  "공통으로 확인해 주세요",
    summary: "켜 두었는데도 알림이 오지 않을 때 확인할 것들이에요.",
    steps: [
      "알림은 기기마다 따로 켜요. 휴대폰을 바꾸거나 여러 대를 쓰면 각 기기에서 [알림 받기]를 눌러 주세요.",
      "방해 금지 · 집중 모드가 켜져 있으면 알림이 보이지 않아요.",
      "절전(저전력) 모드에서는 알림이 늦게 올 수 있어요.",
      "다른 계정으로 로그인했던 기기라면 [알림 받기]를 다시 눌러 주세요.",
    ],
  },
];
