-- 060_payment_fee_rates.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다(매출 화면이 이 표를 읽는다).
SET search_path TO public_online;

DROP TABLE IF EXISTS payment_fee_rates;
DELETE FROM schema_migrations WHERE name = '060_payment_fee_rates.sql';
