-- 주문을 취소한 시각. 회원이 취소하거나, 운영진이 취소하거나, 새 주문·선호 조건 저장으로 입금 대기 주문이 자동 취소될 때 기록한다.
-- 이미 취소된 예전 주문은 취소 시각을 알 수 없어 마지막 수정 시각(updated_at)으로 채운다.

ALTER TABLE payment_orders ADD COLUMN cancelled_at TIMESTAMPTZ;
UPDATE payment_orders SET cancelled_at = updated_at WHERE status = 'cancelled';

COMMENT ON COLUMN payment_orders.cancelled_at IS '주문을 취소한 시각. NULL=취소되지 않음(status 가 cancelled 일 때만 값이 있다)';
