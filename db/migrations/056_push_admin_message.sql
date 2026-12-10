-- 운영진이 회원에게 직접 보내는 알림(kind = 'admin_message').
-- 별도 테이블을 만들지 않고 회원 푸시 알림 기록(member_push_notifications)에 "누가 보냈는가"(sender_admin_id)만 더한다.
-- 읽음 여부는 기존 read_at 이 원본이라 관리자는 그것을 그대로 읽는다(복사하지 않는다).
-- 시스템이 자동으로 보내는 알림(소개·결제 확인 등)은 sender_admin_id 가 NULL 이다.
-- 보관: 시스템 알림은 7일, 운영진 알림(admin_message)은 30일 뒤 예약 작업이 지운다(코드: purgeOldPushNotifications, ADMIN_MESSAGE_KEEP_DAYS).

ALTER TABLE member_push_notifications ADD COLUMN sender_admin_id BIGINT REFERENCES admin_accounts (id) ON DELETE SET NULL;
COMMENT ON COLUMN member_push_notifications.sender_admin_id IS '이 알림을 직접 보낸 관리자(admin_accounts.id). NULL = 시스템이 자동으로 보낸 알림이거나 보낸 관리자 계정이 삭제됨. 값이 없는 상태 자체가 "시스템 발송"이라 NULL 을 허용한다';
COMMENT ON COLUMN member_push_notifications.kind IS '알림 종류(PUSH_KIND): introduction, chosen_me, mutual, plan_confirmed, match_confirmed, contact_open, refunded, approved, rejected, deadline_soon, no_reply_soon, no_reply_back, suspended, test, admin_message(운영진이 직접 보냄. 30일 보관)';
COMMENT ON TABLE  member_push_notifications IS '회원에게 보낸 푸시 알림 기록. 시스템 알림은 7일, 운영진 알림(admin_message)은 30일이 지나면 예약 작업이 지운다. 회원 앱 뱃지 숫자의 원본(안 읽은 수)';

CREATE INDEX member_push_notifications_admin_message_idx ON member_push_notifications (id DESC) WHERE kind = 'admin_message';

-- down:
--   DROP INDEX member_push_notifications_admin_message_idx;
--   ALTER TABLE member_push_notifications DROP COLUMN sender_admin_id;
--   (admin_message 기록은 남는다. 필요하면 DELETE FROM member_push_notifications WHERE kind = 'admin_message';)
