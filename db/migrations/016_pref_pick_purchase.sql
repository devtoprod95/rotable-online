-- 선호 조건(중요 조건) 추가 구매. 기본 개수(member_accounts.pref_pick_limit, 기본 2)는 무료이고, 그 이상은 1개당 pref_pick_price 원으로 최대 개수(코드 PREF_PICK_LIMIT.MAX = 6)까지 구매한다.
-- 구매한 개수는 따로 저장하지 않는다: 고를 수 있는 개수 = 기본 개수 + 입금 확인된 kind='pick' 주문의 pick_count 합계(최대 개수 이하).
-- 결제는 이용권·매칭권과 같은 주문 테이블(payment_orders)과 같은 입금 확인 흐름을 쓴다.

ALTER TABLE payment_settings ADD COLUMN pref_pick_price INTEGER NOT NULL DEFAULT 5000;
ALTER TABLE payment_settings ADD CONSTRAINT payment_settings_pick_price_check CHECK (pref_pick_price >= 0);
COMMENT ON COLUMN payment_settings.pref_pick_price IS '선호 조건 1개를 추가로 고를 수 있는 가격(원). 관리자가 설정. 0=아직 정하지 않음(구매 불가)';

ALTER TABLE payment_orders ADD COLUMN pick_count SMALLINT NOT NULL DEFAULT 0;
COMMENT ON COLUMN payment_orders.pick_count IS '선호 조건 추가 주문(kind=pick)의 추가 개수. 그 밖의 주문은 0';

ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_kind_check;
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_kind_check CHECK (kind IN ('plan', 'match', 'pick'));
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_target_check;
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_target_check CHECK (
    (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL     AND pick_count = 0) OR
    (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL AND pick_count = 0) OR
    (kind = 'pick'  AND plan_id IS NULL     AND introduction_id IS NULL     AND pick_count > 0)
);
COMMENT ON COLUMN payment_orders.kind   IS 'plan=이용권, match=매칭권, pick=선호 조건 추가';
COMMENT ON COLUMN payment_orders.amount IS '주문 시점의 결제 금액(원) 스냅샷(원본 ticket_plans.price / payment_settings.match_ticket_price / payment_settings.pref_pick_price × pick_count)';

COMMENT ON COLUMN member_accounts.pref_pick_limit IS '회원이 무료로 고를 수 있는 선호 조건 기본 개수. 0=아직 정하지 않음(승인 전). 승인할 때 운영진이 정한다(기본 2). 추가 구매분은 payment_orders(kind=pick)에서 계산한다';
