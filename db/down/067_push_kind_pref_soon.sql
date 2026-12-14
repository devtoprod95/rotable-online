-- 067_push_kind_pref_soon.sql 되돌리기. 수동 실행 전용. 컬럼 설명만 예전으로 돌린다.
SET search_path TO public_online;

COMMENT ON COLUMN member_push_notifications.kind IS '알림 종류(PUSH_KIND): introduction, chosen_me, mutual, plan_confirmed, match_confirmed, contact_open, refunded, approved, rejected, deadline_soon, no_reply_soon, no_reply_back, suspended, test, admin_message(운영진이 직접 보냄. 30일 보관)';
DELETE FROM schema_migrations WHERE name = '067_push_kind_pref_soon.sql';
