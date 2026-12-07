/**
 * 관리자 앱 푸시 알림 종류와 문구. 단일 저장소. 알림을 켠 모든 운영진 기기로 보낸다(sendPushToAdmins).
 * 잠금 화면에 그대로 보이므로 회원 이름·연락처는 넣지 않는다. 누르면 url 로 연다.
 */
export const ADMIN_PUSH = {
  SIGNUP:     "signup",     // 새 가입(심사 대기)
  REAPPLY:    "reapply",    // 승인 거절 회원이 다시 승인 요청
  SUSPENDED:  "suspended",  // 예약 작업이 회원을 정지함
  JOB_FAILED: "job_failed", // 예약 작업 실패
  TEST:       "test",       // 관리자가 알림 설정에서 보내는 테스트
} as const;

export type AdminPushKind = (typeof ADMIN_PUSH)[keyof typeof ADMIN_PUSH];

export const ADMIN_PUSH_MESSAGE: Record<AdminPushKind, { title: string; body: string; url: string }> = {
  [ADMIN_PUSH.SIGNUP]:     { title: "🆕 새 가입 신청이 있어요",       body: "심사 대기 회원을 확인해 주세요.",                 url: "/admin/members?status=pending" },
  [ADMIN_PUSH.REAPPLY]:    { title: "🔁 재승인 요청이 있어요",        body: "보완해서 다시 요청한 회원을 확인해 주세요.",       url: "/admin/members?reapply=yes" },
  [ADMIN_PUSH.SUSPENDED]:  { title: "⛔ 회원이 정지되었어요",         body: "예약 작업이 회원을 정지했어요. 상대가 구매했던 매칭권은 자동으로 돌려드렸어요.", url: "/admin/members?status=suspended" },
  [ADMIN_PUSH.JOB_FAILED]: { title: "⚠️ 예약 작업이 실패했어요",       body: "서버 대시보드에서 실행 기록을 확인해 주세요.",     url: "/admin/server" },
  [ADMIN_PUSH.TEST]:       { title: "🔔 관리자 테스트 알림",          body: "이 기기로 관리자 알림이 잘 와요.",                 url: "/admin" },
};

/** 관리자 화면이 구독·해제할 때 쓰는 주소. */
export const ADMIN_PUSH_API_URL = "/api/admin/push";
