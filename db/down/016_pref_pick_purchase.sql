-- 016_pref_pick_purchase.sql 되돌리기. 수동 실행 전용. 선호 조건 추가 구매 주문이 사라진다.
SET search_path TO public_online;

DELETE FROM payment_orders WHERE kind = 'pick';
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_target_check;
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_kind_check;
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_kind_check CHECK (kind IN ('plan', 'match'));
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_target_check CHECK (
    (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL) OR
    (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL)
);
ALTER TABLE payment_orders DROP COLUMN IF EXISTS pick_count;
COMMENT ON COLUMN payment_orders.kind   IS 'plan=이용권, match=매칭권';
COMMENT ON COLUMN payment_orders.amount IS '주문 시점의 결제 금액(원) 스냅샷(원본 ticket_plans.price / payment_settings.match_ticket_price)';

ALTER TABLE payment_settings DROP CONSTRAINT IF EXISTS payment_settings_pick_price_check;
ALTER TABLE payment_settings DROP COLUMN IF EXISTS pref_pick_price;

COMMENT ON COLUMN member_accounts.pref_pick_limit IS '회원이 고를 수 있는 선호 조건 최대 수. 0=아직 정하지 않음(승인 전). 승인할 때 운영진이 정한다';
DELETE FROM schema_migrations WHERE name = '016_pref_pick_purchase.sql';
