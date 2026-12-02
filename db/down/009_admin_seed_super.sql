-- 009_admin_seed_super.sql 되돌리기. 수동 실행 전용. devtoprod 계정(과 그 세션·역할 연결)이 사라진다.
SET search_path TO public_online;

DELETE FROM admin_accounts WHERE username = 'devtoprod';
ALTER TABLE admin_sessions ALTER COLUMN admin_id DROP NOT NULL;
COMMENT ON COLUMN admin_sessions.admin_id IS 'NULL=환경변수(ADMIN_ID) 내장 최고관리자의 세션';

DELETE FROM schema_migrations WHERE name = '009_admin_seed_super.sql';
