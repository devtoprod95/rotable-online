/**
 * 서버 대시보드(/admin/server)가 쓰는 이름·기준값. 단일 저장소.
 * 예약 작업의 목록·주기는 여기서만 정한다. DB에는 자동 실행을 끈 작업(system_job_pauses)과 실행 기록(system_job_runs)을 둔다.
 * 새 예약 작업을 만들면 SYSTEM_JOBS 에 항목을 넣고 src/features/system/server/jobs.ts 에 같은 key 의 실행 함수를 만든다.
 */

export const SCHEDULER_TIMEZONE = "Asia/Seoul";

export const SYSTEM_JOBS = [
  {
    key:         "purge-system-logs",
    label:       "모니터링 기록 정리",
    cron:        "0 3 * * *",
    when:        "매일 새벽 3시",
    description: "보관 기간(운영 7일, 개발 1일)이 지난 느린 쿼리·오류 기록과 작업 실행 기록을 지워요. 유입 경로 접속 기록은 7일이 지나면 스냅샷(날짜별 합계)만 남기고, 가입하지 않은 기록은 지워요.",
  },
  {
    key:         "purge-push-notifications",
    label:       "푸시 알림 기록 정리",
    cron:        "10 3 * * *",
    when:        "매일 새벽 3시 10분",
    description: "회원·관리자에게 보낸 푸시 알림 기록을 7일(운영진이 직접 보낸 회원 알림은 30일)이 지나면 읽음 여부와 상관없이 지워요. 지우면 앱 숫자 뱃지(안 읽은 알림 수)에서도 빠져요.",
  },
  {
    key:         "purge-withdrawn-members",
    label:       "탈퇴 회원 보관 기한 정리",
    cron:        "20 3 * * *",
    when:        "매일 새벽 3시 20분",
    description: "탈퇴 후 분리 보관 기간(5년)이 지난 회원의 이름·휴대폰 번호를 지워요. 주문 기록은 이름 없이 남아요.",
  },
  {
    key:         "auto-introduce",
    label:       "자동 소개",
    cron:        "5 9-21 * * *",
    when:        "매일 9~21시 매시 5분",
    description: "소개가 필요한 회원(승인 완료 · 남은 소개 있음 · 선호 조건 저장 · 마지막 소개 후 2일 경과)에게 소개하기 화면의 시스템 추천(선호 조건을 모두 충족한 후보)을 소개해요. 답하지 않은 받은 소개가 남은 회원과 추천할 후보가 없는 회원은 건너뛰고, 후보가 모자라면 있는 만큼만 소개해요. 소개하면 회원에게 푸시를, 운영진 텔레그램에 소개 정보를 보내요.",
  },
  {
    key:         "suspend-unpaid-match",
    label:       "매칭권 미구매 회원 정지",
    cron:        "0 * * * *",
    when:        "매시 정각",
    description: "서로 매칭 희망 후 2일 안에 매칭권이 없으면 연결이 끝나고 상대의 매칭권이 돌아와요. ON일 때만 미구매 회원을 정지해요.",
  },
  {
    key:         "suspend-pref-unsaved",
    label:       "선호 조건 미저장 회원 정지",
    cron:        "20 * * * *",
    when:        "매시 20분",
    description: "승인 완료 뒤 소개권 결제가 확인되고 5일이 지나도록 선호 조건을 저장하지 않은 회원을 정지하고 사유를 남겨요. 0개로 저장해도 저장한 것으로 봐요. 정지를 복구하면 복구한 때부터 다시 5일을 세요.",
  },
  {
    key:         "remind-pref-unsaved",
    label:       "선호 조건 저장 기한 알림",
    cron:        "50 * * * *",
    when:        "매시 50분",
    description: "선호 조건 저장 기한(소개권 결제 확인 후 5일)까지 24시간이 남지 않은 회원에게 한 번 푸시 알림을 보내요.",
  },
  {
    key:         "remind-unpaid-match",
    label:       "매칭권 결제 기한 알림",
    cron:        "30 * * * *",
    when:        "매시 30분",
    description: "매칭권 결제 기한(서로 매칭 희망 후 2일)까지 24시간이 남지 않은 회원에게 한 번 푸시 알림을 보내요.",
  },
  {
    key:         "expire-no-reply",
    label:       "무응답 회원 정지",
    cron:        "10 * * * *",
    when:        "매시 10분",
    description: "2일 동안 답이 없으면 자동 패스하고 매칭 희망을 보낸 분에게 알림과 함께 소개 횟수를 돌려줘요. ON일 때만 무응답 회원을 정지해요.",
  },
  {
    key:         "remind-no-reply",
    label:       "무응답 기한 알림",
    cron:        "40 * * * *",
    when:        "매시 40분",
    description: "매칭 희망·받은 소개에 답할 기한(2일)까지 24시간이 남지 않은 회원에게 한 번 푸시 알림을 보내요.",
  },
] as const;

export type SystemJobKey = (typeof SYSTEM_JOBS)[number]["key"];

/** 회원 정지 스위치를 꺼도 기한이 끝난 소개와 매칭권은 정리한다. */
export const JOB_WHEN_OFF: Partial<Record<SystemJobKey, string>> = {
  "expire-no-reply":      "자동 패스만",
  "suspend-unpaid-match": "매칭권 반환·재적용만",
};

export const isSystemJobKey = (value: string): value is SystemJobKey => SYSTEM_JOBS.some((job) => job.key === value);

export const JOB_RUN_STATUS = { RUNNING: "running", SUCCESS: "success", FAILED: "failed" } as const;
export type JobRunStatus = (typeof JOB_RUN_STATUS)[keyof typeof JOB_RUN_STATUS];

export const JOB_RUN_STATUS_LABEL: Record<JobRunStatus, string> = {
  running: "실행 중",
  success: "성공",
  failed:  "실패",
};

export const JOB_TRIGGER_LABEL: Record<string, string> = {
  schedule: "예약",
  manual:   "수동",
};

export const SYSTEM_LOG_KIND = { SLOW_QUERY: "slow_query", ERROR: "error" } as const;
export type SystemLogKind = (typeof SYSTEM_LOG_KIND)[keyof typeof SYSTEM_LOG_KIND];

export const SLOW_QUERY_MS       = 3000; // 이 시간 이상 걸린 쿼리를 기록한다. 운영은 서버와 DB 사이 왕복·새 연결 비용으로 가벼운 쿼리도 0.5~2.5초가 나와(연결 대기 0 인데도) 코드로 줄일 수 없는 기록이 쌓여, 진짜 무거운 쿼리만 남기려고 높였다
export const LOG_KEEP_DAYS       = process.env.NODE_ENV === "production" ? 7 : 1; // 운영 7일, 개발 1일
export const JOB_STALE_MINUTES   = 10;  // 이 시간이 지나도 끝나지 않은 "실행 중" 기록은 멈춘 것으로 보고 다시 실행을 허용한다
export const SERVER_REFRESH_SECS = 15;

/**
 * 작업 큐(BullMQ, Redis). 작업 이름·표시 이름은 여기서만 정한다.
 * 실행 함수는 src/features/system/server/queue-handlers.ts 에 같은 이름으로 만든다.
 */
export const QUEUE_NAME = "default";

export const QUEUE_JOBS = {
  "test-job": { label: "테스트 작업" },
} as const;

export type QueueJobName = keyof typeof QUEUE_JOBS;

export const isQueueJobName = (value: string): value is QueueJobName => value in QUEUE_JOBS;

/** 접속 중인 관리자: 화면을 연 채로 이 간격마다 활동을 알리고, 마지막 활동이 ONLINE_WINDOW_MIN 분 안이면 접속 중으로 본다. */
export const ADMIN_PRESENCE_PING_SECS = 60;
export const ADMIN_ONLINE_WINDOW_MIN  = 5;
