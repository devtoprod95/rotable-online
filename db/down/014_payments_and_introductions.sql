-- 014_payments_and_introductions.sql 되돌리기. 수동 실행 전용. 이용권·결제 주문·소개 기록이 모두 사라진다.
SET search_path TO public_online;

DROP TABLE IF EXISTS payment_orders;
DROP TABLE IF EXISTS match_introductions;
DROP TABLE IF EXISTS payment_settings;
DROP TABLE IF EXISTS ticket_plans;
DELETE FROM schema_migrations WHERE name = '014_payments_and_introductions.sql';
