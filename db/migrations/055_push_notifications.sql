-- 푸시 알림 기록. 보낸 알림을 받는 사람별로 한 줄씩 남기고, 읽었는지(read_at)를 함께 둔다.
-- 앱 아이콘 숫자 뱃지는 이 기록의 "안 읽은 수"(read_at IS NULL)가 원본이다(회원·관리자 모두). 다른 곳에 숫자를 따로 저장하지 않는다.
-- 보관: 예약 작업 purge-push-notifications 가 매일 새벽 3시 10분에 7일이 지난 기록을 읽음 여부와 상관없이 지운다.
-- title·body·url 은 보낸 시점의 내용을 그대로 남긴 것이다(원본 문구는 src/features/push/domain 의 PUSH_MESSAGE·ADMIN_PUSH_MESSAGE 이고,
-- 테스트 알림·건수가 들어가는 문구는 보낼 때마다 달라서 복사해 둔다).

CREATE TABLE member_push_notifications (
    id         BIGSERIAL    PRIMARY KEY,
    member_id  BIGINT       NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    kind       VARCHAR(30)  NOT NULL,
    title      VARCHAR(100) NOT NULL,
    body       VARCHAR(300) NOT NULL DEFAULT '',
    url        VARCHAR(300) NOT NULL DEFAULT '/home',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    read_at    TIMESTAMPTZ
);
CREATE INDEX member_push_notifications_member_idx  ON member_push_notifications (member_id, read_at);
CREATE INDEX member_push_notifications_created_idx ON member_push_notifications (created_at);
COMMENT ON TABLE  member_push_notifications         IS '회원에게 보낸 푸시 알림 기록. 7일이 지나면 예약 작업이 지운다. 회원 앱 뱃지 숫자의 원본(안 읽은 수)';
COMMENT ON COLUMN member_push_notifications.kind    IS '알림 종류(PUSH_KIND): introduction, chosen_me, mutual, plan_confirmed, match_confirmed, contact_open, refunded, approved, rejected, deadline_soon, no_reply_soon, no_reply_back, suspended, test';
COMMENT ON COLUMN member_push_notifications.title   IS '보낸 시점의 알림 제목(복사본. 원본 문구는 PUSH_MESSAGE)';
COMMENT ON COLUMN member_push_notifications.body    IS '보낸 시점의 알림 내용(복사본)';
COMMENT ON COLUMN member_push_notifications.url     IS '알림을 누르면 이동하는 화면(복사본)';
COMMENT ON COLUMN member_push_notifications.read_at IS '회원이 읽은 시각. NULL = 아직 안 읽음(뱃지 숫자에 포함). 값이 없는 상태 자체가 "안 읽음"이라 NULL 을 허용한다';

CREATE TABLE admin_push_notifications (
    id         BIGSERIAL    PRIMARY KEY,
    admin_id   BIGINT       NOT NULL REFERENCES admin_accounts (id) ON DELETE CASCADE,
    kind       VARCHAR(30)  NOT NULL,
    title      VARCHAR(100) NOT NULL,
    body       VARCHAR(300) NOT NULL DEFAULT '',
    url        VARCHAR(300) NOT NULL DEFAULT '/admin',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    read_at    TIMESTAMPTZ
);
CREATE INDEX admin_push_notifications_admin_idx   ON admin_push_notifications (admin_id, read_at);
CREATE INDEX admin_push_notifications_created_idx ON admin_push_notifications (created_at);
COMMENT ON TABLE  admin_push_notifications         IS '운영진에게 보낸 푸시 알림 기록. 사용 중인 관리자마다 한 줄씩(읽음이 사람마다 다르다). 7일이 지나면 예약 작업이 지운다. 관리자 앱 뱃지 숫자의 원본(안 읽은 수)';
COMMENT ON COLUMN admin_push_notifications.kind    IS '알림 종류(ADMIN_PUSH): signup, reapply, suspended, job_failed, test';
COMMENT ON COLUMN admin_push_notifications.title   IS '보낸 시점의 알림 제목(복사본. 원본 문구는 ADMIN_PUSH_MESSAGE)';
COMMENT ON COLUMN admin_push_notifications.body    IS '보낸 시점의 알림 내용(복사본. 건수가 들어가는 문구가 있다)';
COMMENT ON COLUMN admin_push_notifications.url     IS '알림을 누르면 이동하는 화면(복사본)';
COMMENT ON COLUMN admin_push_notifications.read_at IS '이 관리자가 읽은 시각. NULL = 아직 안 읽음(뱃지 숫자에 포함). 값이 없는 상태 자체가 "안 읽음"이라 NULL 을 허용한다';

-- 되돌리기: DROP TABLE admin_push_notifications; DROP TABLE member_push_notifications;
