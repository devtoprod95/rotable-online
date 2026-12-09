-- 052_lifetime_plan_and_pick_count.sql 되돌리기. 수동 실행 전용.
-- 평생소개권 주문이 있으면 이용권 행을 지울 수 없으니(ON DELETE RESTRICT) 먼저 그 주문·지급을 정리해야 한다.
-- 중요 조건 개수는 회원 행(pref_pick_limit)에 그대로 남기고, 이용권 주문의 추가 개수는 0 으로 되살린다.
SET search_path TO public_online;

ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_target_check;
ALTER TABLE payment_orders ADD COLUMN pick_count SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_target_check CHECK (
    (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL     AND pick_count >= 0) OR
    (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL AND pick_count = 0)
);
COMMENT ON COLUMN payment_orders.pick_count IS '이용권 주문(kind=plan)과 함께 산 선호 조건 추가 개수(기본 개수 외). 매칭권 주문은 0';

ALTER TABLE member_accounts DROP CONSTRAINT member_accounts_pref_pick_limit_check;
ALTER TABLE member_accounts ALTER COLUMN pref_pick_limit SET DEFAULT 0;

DELETE FROM ticket_plans WHERE unlimited;
ALTER TABLE ticket_plans DROP CONSTRAINT ticket_plans_count_check;
ALTER TABLE ticket_plans ADD  CONSTRAINT ticket_plans_count_check CHECK (profile_count > 0);
ALTER TABLE ticket_plans DROP COLUMN unlimited;
