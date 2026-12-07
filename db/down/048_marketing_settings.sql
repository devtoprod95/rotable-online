-- 048_marketing_settings.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다(테이블이 없으면 홍보 카드를 읽지 못한다).
SET search_path TO public_online;

DROP TABLE IF EXISTS marketing_settings;
DELETE FROM schema_migrations WHERE name = '048_marketing_settings.sql';
