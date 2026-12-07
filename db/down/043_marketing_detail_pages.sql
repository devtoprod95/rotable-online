-- 043_marketing_detail_pages.sql 되돌리기. 수동 실행 전용. 저장본이 모두 지워진다.
SET search_path TO public_online;

DROP TABLE IF EXISTS marketing_detail_pages;
DELETE FROM schema_migrations WHERE name = '043_marketing_detail_pages.sql';
