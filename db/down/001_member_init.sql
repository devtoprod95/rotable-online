-- 001_member_init.sql 되돌리기. 수동 실행 전용(마이그레이션 러너는 이 폴더를 읽지 않는다).
-- rotable 과 같은 DB 이므로 반드시 public_online 스키마 안에서만 실행한다. (public 은 search_path 에 넣지 않는다)
SET search_path TO public_online;

DROP TABLE IF EXISTS member_sessions;
DROP TABLE IF EXISTS member_photos;
DROP TABLE IF EXISTS member_profiles;
DROP TABLE IF EXISTS member_accounts;
DELETE FROM schema_migrations WHERE name = '001_member_init.sql';
