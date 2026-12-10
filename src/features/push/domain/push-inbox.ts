/**
 * 푸시 알림 기록(받은 알림 목록·읽음·앱 뱃지)에 쓰는 이름·기준값. 단일 저장소.
 * 기록은 member_push_notifications · admin_push_notifications 에 쌓고, 앱 아이콘 숫자 뱃지는 그 기록의 "안 읽은 수"다.
 */

/** 이 기간(일)이 지난 기록은 읽음 여부와 상관없이 예약 작업(purge-push-notifications)이 지운다. 화면 안내 문구도 이 값을 쓴다. 운영진이 직접 보낸 회원 알림(admin_message)은 ADMIN_MESSAGE_KEEP_DAYS 를 쓴다. */
export const PUSH_KEEP_DAYS = 7;

/** 운영진이 직접 보낸 알림(admin_message)의 보관 기간(일). 서비스 알림보다 오래 두어 회원이 다시 볼 수 있게 한다. */
export const ADMIN_MESSAGE_KEEP_DAYS = 30;

/** 목록 화면에 한 번에 보여 주는 개수(회원). 보관 기간이 짧아 쪽 나누기 없이 최근 것만 보여 준다. */
export const MEMBER_PUSH_LIST_LIMIT = 100;

export const MEMBER_PUSH_LIST_PATH = "/me/alerts";
export const ADMIN_PUSH_LIST_PATH  = "/admin/notifications";

/** 읽음 처리 API. 본문 { id } = 알림 하나, { all: true } = 모두 읽음. 응답 data = { unread } (남은 안 읽은 수). 서비스 워커도 알림을 누를 때 이 주소를 부른다. */
export const MEMBER_PUSH_READ_API = "/api/member/push/read";
export const ADMIN_PUSH_READ_API  = "/api/admin/push/read";

/** 가장 최근 알림 한 건(알림 카드가 새 알림 신호를 받으면 읽는다). 새 알림 신호는 LiveRefresh 가 이 이름의 브라우저 이벤트로 알린다. */
export const MEMBER_PUSH_LATEST_API = "/api/member/push/latest";
export const MEMBER_NOTICE_EVENT    = "member-notice";

export interface PushNotificationItem {
  id:        number;
  kind:      string;
  title:     string;
  body:      string;
  url:       string;
  createdAt: Date;
  read:      boolean;
}

/** 목록 화면(서버 컴포넌트) → 클라이언트 컴포넌트로 넘기는 형태(Date 대신 문자열). */
export interface PushNotificationView extends Omit<PushNotificationItem, "createdAt"> {
  createdAt: string;
}

/** 운영진이 직접 보내는 알림(최고관리자) 입력 기준. 제목·내용 길이는 member_push_notifications 컬럼과 같다. */
export const ADMIN_MESSAGE_TITLE_MAX = 100;
export const ADMIN_MESSAGE_BODY_MAX  = 300;
export const ADMIN_MESSAGE_MAX_TO    = 50;  // 한 번에 보낼 수 있는 회원 수
export const ADMIN_MESSAGE_PAGE_SIZE = 30;  // 보낸 내역 쪽 크기
export const ADMIN_MESSAGE_API       = "/api/admin/push-messages";
export const ADMIN_MESSAGE_PATH      = "/admin/push-messages";
