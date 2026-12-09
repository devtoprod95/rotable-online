-- 평생소개권(오픈 이벤트)을 추가하고, 중요 조건 개수를 이용권에서 떼어 회원이 가진 개수로 바꾼다.
--
-- 1) 평생소개권: 소개 횟수 제한이 없는 이용권. ticket_plans.unlimited = true 이고 profile_count 는 0 이다.
--    이 이용권 주문(결제 완료)이 있는 회원은 남은 소개 수를 무제한으로 본다(판정: src/features/payment/server/repository/quota.ts).
--    한 계정에 한 번만 지급한다(지급 코드가 확인. 재가입하면 새 계정이라 다시 받을 수 있다).
--    가격의 원본은 오픈 이벤트 참가비(코드 OPEN_EVENT.price)라 price 는 0 으로 두고, 결제 설정·회원 구매 화면에 보이지 않는다.
--
-- 2) 중요 조건 개수: member_accounts.pref_pick_limit 하나가 원본이다(회원이 가진 개수, 기본 1).
--    따로 결제받으면 운영진이 회원 상세에서 직접 바꾼다. 이용권 주문의 추가 개수(payment_orders.pick_count)는 없앤다.
--    기존 회원은 1 + 이용권과 함께 산 추가 개수(가장 큰 값)로 옮겨, 이미 산 개수를 잃지 않게 한다(최대 6).

ALTER TABLE ticket_plans ADD COLUMN unlimited BOOLEAN NOT NULL DEFAULT false;
COMMENT ON COLUMN ticket_plans.unlimited IS '소개 횟수 제한 없음(평생소개권). true 면 profile_count = 0 이고, 이 이용권 주문이 있는 회원은 남은 소개 수를 무제한으로 본다. 한 계정에 한 번만 지급한다';

ALTER TABLE ticket_plans DROP CONSTRAINT ticket_plans_count_check;
ALTER TABLE ticket_plans ADD  CONSTRAINT ticket_plans_count_check CHECK ((unlimited AND profile_count = 0) OR (NOT unlimited AND profile_count > 0));

INSERT INTO ticket_plans (name, profile_count, price, sort_order, unlimited) VALUES ('평생소개권', 0, 0, 0, true);

COMMENT ON TABLE  ticket_plans       IS '이용권 종류. 소개 수가 정해진 Basic~Premium 과 소개 횟수 제한이 없는 평생소개권(unlimited)';
COMMENT ON COLUMN ticket_plans.price IS '결제 금액(원). 관리자가 설정. 0=아직 정하지 않음. 평생소개권은 오픈 이벤트 참가비(코드 OPEN_EVENT.price)가 원본이라 0';

UPDATE member_accounts a
   SET pref_pick_limit = LEAST(6, 1 + COALESCE((
         SELECT MAX(o.pick_count) FROM payment_orders o
          WHERE o.member_id = a.id AND o.kind = 'plan' AND o.status = 'confirmed'
       ), 0));
ALTER TABLE member_accounts ALTER COLUMN pref_pick_limit SET DEFAULT 1;
ALTER TABLE member_accounts ADD CONSTRAINT member_accounts_pref_pick_limit_check CHECK (pref_pick_limit BETWEEN 1 AND 6);
COMMENT ON COLUMN member_accounts.pref_pick_limit IS '회원이 가진 중요 조건 개수(기본 1, 최대 6). 영구적으로 쓰고, 따로 결제받으면 운영진이 회원 상세에서 바꾼다. 이용권과는 관계없다';

ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_target_check;
ALTER TABLE payment_orders DROP COLUMN pick_count;
ALTER TABLE payment_orders ADD  CONSTRAINT payment_orders_target_check CHECK (
    (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL) OR
    (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL)
);
COMMENT ON COLUMN payment_orders.kind   IS 'plan=이용권, match=매칭권';
COMMENT ON COLUMN payment_orders.amount IS '주문 시점의 결제 금액(원) 스냅샷. 이용권 = ticket_plans.price, 매칭권 = payment_settings.match_ticket_price';
