-- 지급(payment_grants)에서 이용권 내용(plan_id·pick_count)을 없앤다. 이용권의 내용(이용권·소개 수·선호 조건 추가 개수)의 원본은 주문(payment_orders)이고,
-- 지급은 "누가·언제·무슨 명목으로·누가 줬는가"와 매칭권 장수만 저장한다. 이용권 지급의 내용은 grant_id 로 연결된 주문에서 읽는다.

-- 주문 없이 지급 행만 있는 이용권(직접 넣은 데이터 등)은 주문을 먼저 만들어 이용권으로 쓸 수 있게 한다.
INSERT INTO payment_orders (member_id, kind, plan_id, grant_id, profile_count, pick_count, amount, status, confirmed_at)
SELECT g.member_id, 'plan', g.plan_id, g.id, p.profile_count, g.pick_count, 0, 'confirmed', g.created_at
  FROM payment_grants g
  JOIN ticket_plans p ON p.id = g.plan_id
 WHERE g.kind = 'plan'
   AND NOT EXISTS (SELECT 1 FROM payment_orders o WHERE o.grant_id = g.id);

ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_target_check;
ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_pick_check;
ALTER TABLE payment_grants DROP COLUMN plan_id;
ALTER TABLE payment_grants DROP COLUMN pick_count;
ALTER TABLE payment_grants ADD CONSTRAINT payment_grants_target_check CHECK (kind = 'match' OR quantity = 1);
COMMENT ON COLUMN payment_grants.kind     IS 'plan=이용권(내용은 grant_id 로 연결된 payment_orders 가 원본), match=매칭권 보유 수';
COMMENT ON COLUMN payment_grants.quantity IS '매칭권 지급(kind=match)의 장수. 이용권 지급은 1';
