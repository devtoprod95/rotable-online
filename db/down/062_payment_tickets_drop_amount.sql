-- 062_payment_tickets_drop_amount.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다.
-- amount 를 다시 만들고(결제에서 나온 이용권은 0), 이전한 예전 주문의 금액을 이용권으로 되돌린 뒤 그 결제를 지운다.
SET search_path TO public_online;

ALTER TABLE payment_tickets ADD COLUMN amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payment_tickets ADD CONSTRAINT payment_tickets_amount_check CHECK (amount >= 0);

UPDATE payment_tickets t
   SET amount = p.amount, purchase_id = NULL
  FROM payment_purchases p
 WHERE t.purchase_id = p.id AND p.reason = '계좌이체 구매(예전 주문 이전)';
DELETE FROM payment_purchases p
 WHERE p.reason = '계좌이체 구매(예전 주문 이전)'
   AND NOT EXISTS (SELECT 1 FROM payment_tickets t WHERE t.purchase_id = p.id);

ALTER TABLE payment_tickets ADD CONSTRAINT payment_tickets_purchase_check CHECK (purchase_id IS NULL OR amount = 0);
COMMENT ON COLUMN payment_tickets.amount IS '쓰지 않음. 예전 주문의 금액만 남아 있다';

DELETE FROM schema_migrations WHERE name = '062_payment_tickets_drop_amount.sql';
