-- 선호 조건 추가를 따로 사지 않고 이용권과 함께(세트로) 산다.
-- 이용권 주문(kind=plan)의 pick_count = 기본 개수(member_accounts.pref_pick_limit)에 더해 추가로 고를 수 있는 개수. 금액 = 이용권 가격 + 개당 가격(payment_settings.pref_pick_price) × pick_count.
-- 고를 수 있는 개수는 영구가 아니라 "지금 이용권"(입금 확인된 가장 최근 이용권 주문)의 pick_count 로 계산한다. 이용권을 다시 사면 그 주문의 개수로 바뀐다.
-- 따로 사던 선호 조건 추가 주문(kind=pick)은 개발 중 데이터뿐이라 지운다.
--
-- 오픈 기념 이벤트: 운영진이 승인 화면에서 회원별로 적용하면, 이용권 주문이 한 번도 없는 회원에게
-- 첫 번째 이용권(sort_order 가 가장 앞, Basic)을 0원·결제 완료 주문으로 자동으로 넣어 준다(기본 선호 조건 개수 포함, 추가 개수 0).
-- 적용하지 않으면 승인 뒤 회원이 이용권(+선호 조건 추가)을 결제하고 운영진이 확인해야 소개가 시작된다.
-- payment_settings.open_event_enabled 는 승인 화면 스위치의 처음 값(기본값)일 뿐이다.

DELETE FROM payment_orders WHERE kind = 'pick';

ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_target_check;
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_kind_check;
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_kind_check CHECK (kind IN ('plan', 'match'));
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_target_check CHECK (
    (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL     AND pick_count >= 0) OR
    (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL AND pick_count = 0)
);

COMMENT ON COLUMN payment_orders.kind       IS 'plan=이용권(선호 조건 추가 개수 포함), match=매칭권';
COMMENT ON COLUMN payment_orders.pick_count IS '이용권 주문(kind=plan)과 함께 산 선호 조건 추가 개수(기본 개수 외). 매칭권 주문은 0';
COMMENT ON COLUMN payment_orders.amount     IS '주문 시점의 결제 금액(원) 스냅샷. 이용권 = ticket_plans.price + payment_settings.pref_pick_price × pick_count, 매칭권 = payment_settings.match_ticket_price';
COMMENT ON COLUMN member_accounts.pref_pick_limit IS '이용권에 포함된 선호 조건 기본 개수. 0=아직 정하지 않음(승인 전). 승인할 때 운영진이 정한다(기본 2). 추가 개수는 지금 이용권 주문(payment_orders.pick_count)에서 계산한다';

ALTER TABLE payment_settings ADD COLUMN open_event_enabled BOOLEAN NOT NULL DEFAULT false;
COMMENT ON COLUMN payment_settings.open_event_enabled IS '승인 화면의 "오픈 기념 이벤트 적용" 스위치 처음 값. 실제 적용은 회원별로 승인할 때 정한다(적용하면 첫 이용권 Basic 을 0원 결제 완료로 지급, 최초 1회)';
