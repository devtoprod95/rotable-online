-- 058_marketing_platform_prices.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다(테이블이 없으면 상세페이지 가격을 읽지 못한다).
SET search_path TO public_online;

DROP TABLE IF EXISTS marketing_platform_prices;
DELETE FROM schema_migrations WHERE name = '058_marketing_platform_prices.sql';
