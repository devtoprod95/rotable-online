import { MATCH_TAB_PATH } from "@/domain/match-tabs";

/**
 * 웹 푸시 알림 종류와 문구. 단일 저장소.
 * 잠금 화면에 그대로 보이므로 상대 이름·사진 같은 개인정보는 넣지 않는다. 누르면 url 로 연다.
 * 보내는 곳: 화면 실시간 갱신(publishToMember)과 같은 자리에서 sendPushToMember(회원, 종류)를 부른다.
 */
export const PUSH_KIND = {
  INTRODUCTION:    "introduction",    // 운영진이 새로운 소개를 보냄
  CHOSEN_ME:       "chosen_me",       // 상대가 나에게 매칭 희망을 보냄
  MUTUAL:          "mutual",          // 서로 매칭 희망이 됨
  PLAN_CONFIRMED:  "plan_confirmed",  // 이용권 결제 확인
  MATCH_CONFIRMED: "match_confirmed", // 매칭권 결제 확인(상대는 아직)
  CONTACT_OPEN:    "contact_open",    // 두 분 모두 매칭권 결제 → 연락처 공개
  REFUNDED:        "refunded",        // 매칭권 환불 완료
  APPROVED:        "approved",        // 가입 승인
  REJECTED:        "rejected",        // 가입 거절
  DEADLINE_SOON:   "deadline_soon",   // 매칭권 결제 기한 하루 전
  TEST:            "test",            // 관리자가 회원 상세에서 보내는 테스트 알림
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
  [PUSH_KIND.PLAN_CONFIRMED]:  { title: "이용권 결제가 확인되었어요",          body: "이제 운영진이 직접 고른 분을 소개해 드릴게요.",                 url: "/home" },
  [PUSH_KIND.MATCH_CONFIRMED]: { title: "매칭권 결제가 확인되었어요",          body: "상대도 매칭권을 구매하면 서로의 연락처가 공개돼요.",            url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.CONTACT_OPEN]:    { title: "📞 상대의 연락처가 공개되었어요",     body: "두 분 모두 매칭권을 구매했어요. 먼저 연락해 보세요.",           url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.REFUNDED]:        { title: "매칭권 환불이 처리되었어요",          body: "환불 내용을 확인해 주세요.",                                    url: MATCH_TAB_PATH.MUTUAL },
  [PUSH_KIND.APPROVED]:        { title: "🎉 가입이 승인되었어요",              body: "이용권을 결제하면 운영진이 소개를 시작해요.",                   url: "/home" },
  [PUSH_KIND.REJECTED]:        { title: "가입 심사 결과가 나왔어요",           body: "홈에서 심사 결과와 안내를 확인해 주세요.",                      url: "/home" },
  [PUSH_KIND.TEST]:            { title: "🔔 테스트 알림이에요",               body: "운영진이 알림이 잘 도착하는지 확인하고 있어요.",                url: "/home" },
  [PUSH_KIND.DEADLINE_SOON]:   { title: "⏰ 내일까지 매칭권을 구매해 주세요",  body: "기한이 지나면 이용이 정지돼요. 서로 매칭 희망 탭에서 구매할 수 있어요.", url: MATCH_TAB_PATH.MUTUAL },
};

/** 앱 설치·알림 자세한 안내 화면. 홈 카드와 내 정보가 이리로 보낸다. */
export const APP_SETUP_PATH = "/me/notifications";

/** 회원 화면이 구독·해제할 때 쓰는 주소. */
export const PUSH_API_URL = "/api/member/push";

/**
 * 알림을 받을 수 있는 조건과 켜는 방법(기기별 순서). 홈의 짧은 카드는 이 화면으로 보내고, 앱 설치 · 알림 설정 화면이 펼쳐서 보여 준다.
 * 기준: 웹 푸시는 iOS 16.4 이상에서 홈 화면에 추가한 웹 앱만 지원한다(사파리·크롬·엣지 모두 홈 화면에 추가할 수 있다). 안드로이드·PC 는 브라우저에서 바로 받을 수 있다.
 */
export const PUSH_CONDITIONS: { device: string; summary: string; steps: string[] }[] = [
  {
    device:  "안드로이드 (크롬)",
    summary: "앱으로 설치하지 않아도 크롬에서 바로 받을 수 있어요.",
    steps: [
      "이 화면 위쪽의 [🔔 알림 받기] 버튼을 눌러 주세요.",
      "화면 위에 \"알림을 보내도록 허용하시겠습니까?\" 창이 뜨면 [허용]을 눌러 주세요.",
      "창이 뜨지 않거나 예전에 차단했다면: 주소창 왼쪽의 아이콘(자물쇠 또는 조절 아이콘) → [권한] → [알림]을 켜고 다시 [알림 받기]를 눌러 주세요.",
      "그래도 오지 않으면 휴대폰 [설정] → [애플리케이션] → [Chrome](앱으로 설치했다면 [Rotable Online]) → [알림]을 허용으로 바꿔 주세요.",
    ],
  },
  {
    device:  "아이폰 · 아이패드 (사파리 · 크롬)",
    summary: "iOS 16.4 이상에서, 홈 화면에 추가한 앱 아이콘으로 열어야만 받을 수 있어요. 사파리·크롬 모두 홈 화면에 추가할 수 있지만, 브라우저 화면(탭)에서는 어느 쪽도 알림을 받을 수 없어요.",
    steps: [
      "iOS 버전 확인: [설정] → [일반] → [정보] → [iOS 버전]이 16.4 이상인지 확인해 주세요.",
      "사파리: 화면 아래 가운데의 공유 버튼(네모 위로 화살표 ⬆️)을 눌러 주세요. 아이패드는 주소창 오른쪽에 있어요.",
      "크롬: 주소창 오른쪽의 공유 버튼(⬆️)을 눌러 주세요.",
      "메뉴를 아래로 내려 [홈 화면에 추가]를 누르고, 오른쪽 위 [추가]를 눌러 주세요.",
      "홈 화면에 생긴 Rotable Online 아이콘을 눌러 앱으로 열어 주세요. 이후에는 꼭 이 아이콘으로 열어 주세요.",
      "앱에서 로그인한 뒤 [내 정보] → [앱 설치 · 알림 설정] → [🔔 알림 받기]를 누르고, \"알림을 보내도록 허용\" 창에서 [허용]을 눌러 주세요.",
      "그래도 오지 않으면 [설정] → [알림] → [Rotable Online] → [알림 허용]이 켜져 있는지 확인해 주세요.",
    ],
  },
  {
    device:  "PC (크롬 · 엣지)",
    summary: "브라우저가 켜져 있는 동안 받아요. 창을 닫아도 브라우저 프로그램이 실행 중이면 받아요.",
    steps: [
      "[🔔 알림 받기]를 누르고, 주소창 아래에 뜨는 창에서 [허용]을 눌러 주세요.",
      "예전에 차단했다면: 주소창 왼쪽의 사이트 정보 아이콘 → [알림]을 [허용]으로 바꾸고 화면을 새로 고쳐 주세요.",
      "윈도우: [설정] → [시스템] → [알림]에서 Chrome(또는 Edge) 알림이 켜져 있는지 확인해 주세요.",
      "맥: [시스템 설정] → [알림] → [Google Chrome](또는 Microsoft Edge)에서 알림 허용을 켜 주세요.",
    ],
  },
  {
    device:  "공통으로 확인해 주세요",
    summary: "켜 두었는데도 알림이 오지 않을 때 확인할 것들이에요.",
    steps: [
      "알림은 기기마다 따로 켜요. 휴대폰과 PC를 같이 쓰면 각각 [알림 받기]를 눌러 주세요.",
      "방해 금지 · 집중 모드가 켜져 있으면 알림이 보이지 않아요.",
      "절전(저전력) 모드에서는 알림이 늦게 올 수 있어요.",
      "다른 계정으로 로그인했던 기기라면 [알림 받기]를 다시 눌러 주세요.",
    ],
  },
];
