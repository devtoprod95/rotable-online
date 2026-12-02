-- 005_member_consents.sql 되돌리기. 수동 실행 전용. 동의 기록이 지워지므로 운영 데이터에서는 실행하지 않는다.
SET search_path TO public_online;

DROP TABLE IF EXISTS member_consents;
DELETE FROM schema_migrations WHERE name = '005_member_consents.sql';
