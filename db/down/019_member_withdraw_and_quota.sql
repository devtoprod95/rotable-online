-- 019_member_withdraw_and_quota.sql 되돌리기. 수동 실행 전용. 소개 수 조정 기록이 사라진다.
-- 탈퇴한 계정이 있으면 status 제약을 되돌릴 수 없으므로, 먼저 탈퇴 계정을 정리(삭제)해야 한다.
SET search_path TO public_online;

DROP TABLE IF EXISTS match_quota_adjustments;
ALTER TABLE member_accounts DROP COLUMN IF EXISTS withdrawn_at;
ALTER TABLE member_accounts DROP CONSTRAINT member_accounts_status_check;
ALTER TABLE member_accounts ADD  CONSTRAINT member_accounts_status_check CHECK (status IN ('pending', 'active', 'rejected', 'suspended'));
COMMENT ON COLUMN member_accounts.status IS 'pending=심사대기, active=소개 대상, rejected=가입 거절(사유는 reject_reason), suspended=정지';
COMMENT ON COLUMN member_accounts.phone  IS '숫자만 저장한 휴대폰 번호(로그인 ID)';
DELETE FROM schema_migrations WHERE name = '019_member_withdraw_and_quota.sql';
