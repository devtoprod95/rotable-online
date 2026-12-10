/**
 * 화면 실시간 갱신(서버 → 회원 브라우저, SSE). 단일 저장소.
 * 서버가 "무엇이 바뀌었는지"만 알리고, 화면은 받으면 서버에서 다시 읽는다(router.refresh). 데이터를 이벤트에 실어 보내지 않는다.
 * 새 이벤트를 쓰려면 아래에 종류를 추가하고, 바뀌는 쪽 서버 코드에서 publishToMember(memberId, 종류) 를 부른다.
 */
export const MEMBER_EVENT = {
  INTRODUCTION: "introduction", // 운영진이 새로 소개함
  MATCH:        "match",        // 매칭 결과가 바뀜(상대 응답, 매칭 성사)
  ORDER:        "order",        // 주문·결제 상태가 바뀜
  STATUS:       "status",       // 회원 상태가 바뀜(승인·거절 등)
  NOTICE:       "notice",       // 받은 알림이 새로 생김(소개·결제·운영진 알림 등 모두). 화면은 헤더 빨간 점을 다시 읽고, 알림 카드를 위에서 내려 보여 준다
} as const;

export type MemberEventType = (typeof MEMBER_EVENT)[keyof typeof MEMBER_EVENT];

export const MEMBER_EVENTS_URL      = "/api/member/events";
export const REALTIME_HEARTBEAT_MS  = 25_000; // 연결이 끊기지 않게 주기적으로 보내는 신호
