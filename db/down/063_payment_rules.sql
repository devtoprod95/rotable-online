-- 063_payment_rules.sql 되돌리기. 수동 실행 전용. 결제 규칙 검사(트리거·함수·인덱스)만 지운다. 데이터는 그대로.
SET search_path TO public_online;

DROP TRIGGER IF EXISTS payment_refunds_check   ON payment_refunds;
DROP TRIGGER IF EXISTS payment_purchases_check ON payment_purchases;
DROP TRIGGER IF EXISTS payment_tickets_check   ON payment_tickets;
DROP FUNCTION IF EXISTS payment_refunds_check();
DROP FUNCTION IF EXISTS payment_purchases_check();
DROP FUNCTION IF EXISTS payment_tickets_check();
DROP FUNCTION IF EXISTS payment_check_refund_total(BIGINT, BIGINT);
DROP INDEX IF EXISTS payment_tickets_plan_purchase_unique;

DELETE FROM schema_migrations WHERE name = '063_payment_rules.sql';
