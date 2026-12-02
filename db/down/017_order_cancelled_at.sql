-- 017_order_cancelled_at.sql 되돌리기. 수동 실행 전용. 주문 취소 시각 기록이 사라진다.
SET search_path TO public_online;

ALTER TABLE payment_orders DROP COLUMN IF EXISTS cancelled_at;
DELETE FROM schema_migrations WHERE name = '017_order_cancelled_at.sql';
