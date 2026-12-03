-- 022_introduction_admin.sql 되돌리기. 수동 실행 전용. 소개한 관리자 기록이 사라진다.
SET search_path TO public_online;

DROP INDEX IF EXISTS match_introductions_created_idx;
ALTER TABLE match_introductions DROP COLUMN IF EXISTS admin_id;
DELETE FROM schema_migrations WHERE name = '022_introduction_admin.sql';
