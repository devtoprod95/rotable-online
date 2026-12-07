-- 045_member_withdrawals.sql 되돌리기. 수동 실행 전용. 보관 중인 탈퇴 회원 이름·연락처가 지워진다.
SET search_path TO public_online;

DROP TABLE IF EXISTS member_withdrawals;
DELETE FROM schema_migrations WHERE name = '045_member_withdrawals.sql';
