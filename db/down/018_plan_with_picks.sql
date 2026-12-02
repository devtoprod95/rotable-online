-- 018_plan_with_picks.sql 되돌리기. 수동 실행 전용. 지운 선호 조건 추가 주문(kind=pick)은 되살리지 않는다.
SET search_path TO public_online;

ALTER TABLE payment_settings DROP COLUMN IF EXISTS open_event_enabled;

UPDATE payment_orders SET pick_count = 0 WHERE kind = 'plan';
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_target_check;
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_kind_check;
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_kind_check CHECK (kind IN ('plan', 'match', 'pick'));
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_target_check CHECK (
    (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL     AND pick_count = 0) OR
    (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL AND pick_count = 0) OR
    (kind = 'pick'  AND plan_id IS NULL     AND introduction_id IS NULL     AND pick_count > 0)
);
COMMENT ON COLUMN payment_orders.kind       IS 'plan=이용권, match=매칭권, pick=선호 조건 추가';
COMMENT ON COLUMN payment_orders.pick_count IS '선호 조건 추가 주문(kind=pick)의 추가 개수. 그 밖의 주문은 0';
COMMENT ON COLUMN payment_orders.amount     IS '주문 시점의 결제 금액(원) 스냅샷(원본 ticket_plans.price / payment_settings.match_ticket_price / payment_settings.pref_pick_price × pick_count)';
COMMENT ON COLUMN member_accounts.pref_pick_limit IS '회원이 무료로 고를 수 있는 선호 조건 기본 개수. 0=아직 정하지 않음(승인 전). 승인할 때 운영진이 정한다(기본 2). 추가 구매분은 payment_orders(kind=pick)에서 계산한다';
DELETE FROM schema_migrations WHERE name = '018_plan_with_picks.sql';
