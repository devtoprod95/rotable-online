-- 수동 실행 전용. 저장한 중지 설정이 사라지고 모든 작업의 자동 실행이 재개된다.
SET search_path TO public_online;

DROP TABLE system_job_pauses;
DELETE FROM schema_migrations WHERE name = '071_system_job_pauses.sql';
