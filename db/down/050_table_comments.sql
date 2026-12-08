-- 050_table_comments.sql 되돌리기. 수동 실행 전용. 테이블 설명만 지우고 데이터는 건드리지 않는다.
SET search_path TO public_online;

COMMENT ON TABLE member_accounts   IS NULL;
COMMENT ON TABLE member_profiles   IS NULL;
COMMENT ON TABLE member_photos     IS NULL;
COMMENT ON TABLE member_sessions   IS NULL;
COMMENT ON TABLE system_job_runs   IS NULL;
COMMENT ON TABLE system_logs       IS NULL;
COMMENT ON TABLE schema_migrations IS NULL;
DELETE FROM schema_migrations WHERE name = '050_table_comments.sql';
