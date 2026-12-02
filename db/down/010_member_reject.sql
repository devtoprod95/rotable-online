-- 010_member_reject.sql 되돌리기. 수동 실행 전용. 거절 사유·시각이 사라지고, 거절 상태인 회원은 심사대기로 돌아간다.
SET search_path TO public_online;

UPDATE member_accounts SET status = 'pending' WHERE status = 'rejected';
ALTER TABLE member_accounts DROP COLUMN reject_reason, DROP COLUMN rejected_at;
ALTER TABLE member_accounts DROP CONSTRAINT member_accounts_status_check;
ALTER TABLE member_accounts ADD CONSTRAINT member_accounts_status_check CHECK (status IN ('pending', 'active', 'suspended'));
COMMENT ON COLUMN member_accounts.status IS 'pending=심사대기, active=소개 대상, suspended=정지';

DELETE FROM schema_migrations WHERE name = '010_member_reject.sql';
