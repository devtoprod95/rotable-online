-- 구매 요청·주문 흐름을 없앤다. 계좌이체·프립은 회원에게 안내만 하고(카카오톡 오픈채팅에 입금자명·구매한 상품, 프립은 리뷰 인증을 남김),
-- 운영진이 확인해 이용권·매칭권을 지급(payment_grants)할 때만 주문 내역(payment_orders)이 생긴다. 그래서 주문은 처음부터 결제 완료다.

DROP TABLE payment_frip_requests;

ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_status_check;
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_status_check CHECK (status IN ('confirmed', 'refunded'));
ALTER TABLE payment_orders ALTER COLUMN status SET DEFAULT 'confirmed';
COMMENT ON COLUMN payment_orders.status IS 'confirmed=결제 완료(운영진이 지급함), refunded=환불 완료(payment_refunds 에 사유)';

-- 같은 소개에 매칭권 주문은 하나만(취소 상태가 없어졌다).
DROP INDEX payment_orders_match_unique;
CREATE UNIQUE INDEX payment_orders_match_unique ON payment_orders (member_id, introduction_id) WHERE kind = 'match';

ALTER TABLE payment_orders DROP COLUMN reported_at;
ALTER TABLE payment_orders DROP COLUMN cancelled_at;
