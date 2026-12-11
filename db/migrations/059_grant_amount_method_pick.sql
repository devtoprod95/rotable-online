-- 지급(payment_grants)에 받은 금액(amount)·결제수단(method)을 넣고, 선호 조건 개수를 지급 종류 'pick' 으로 옮겨 매출을 볼 수 있게 한다.
--
-- 1) 결제는 모두 운영진 지급으로 들어오므로, 받은 돈(금액·결제수단)의 원본은 payment_grants 한 곳이다.
--    지급과 함께 만드는 이용권 주문(payment_orders.amount)은 예전처럼 0 이고 매출 집계에 쓰지 않는다.
--    결제수단은 예전에 명목 문구("계좌이체 구매"·"프립 구매")에 섞여 있었다. 이제 method 컬럼이 원본이고 명목은 사유만 적는다.
-- 2) 선호 조건 추가도 지급이다: kind='pick', quantity=추가한 개수. 보유 개수는 저장하지 않고 계산한다(기본 1 + pick 지급 합계, 최대 6).
--    그래서 member_accounts.pref_pick_limit 을 없앤다. 1보다 큰 회원은 그 차이를 0원·계좌이체 pick 지급으로 옮긴다(금액은 운영진이 나중에 직접 고친다).
-- 3) 기존 지급은 모두 0원·계좌이체로 채운다.
-- 무료는 결제수단이 아니라 금액 0 이다("프립에서 무료"·"계좌이체로 무료"처럼 어디서 받았는지와 함께 세분화한다).

ALTER TABLE payment_grants ADD COLUMN amount INTEGER    NOT NULL DEFAULT 0;
ALTER TABLE payment_grants ADD COLUMN method VARCHAR(5) NOT NULL DEFAULT 'bank';

ALTER TABLE payment_grants ADD CONSTRAINT payment_grants_amount_check CHECK (amount BETWEEN 0 AND 10000000);
ALTER TABLE payment_grants ADD CONSTRAINT payment_grants_method_check CHECK (method IN ('bank', 'frip', 'munto'));

COMMENT ON COLUMN payment_grants.amount IS '이 지급으로 받은 금액(원). 매출의 원본. 0 = 무료 지급(이벤트 보상 등). 결제수단과 따로라 "문토에서 무료"처럼 세분화된다. 이용권 주문(payment_orders.amount)은 0 이고 여기가 원본이다';
COMMENT ON COLUMN payment_grants.method IS '결제수단(어디서 받았는가): bank=계좌이체, frip=프립, munto=문토. 무료 여부는 amount=0 으로 본다';

-- 선호 조건 추가 지급
ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_kind_check;
ALTER TABLE payment_grants ADD  CONSTRAINT payment_grants_kind_check CHECK (kind IN ('plan', 'match', 'pick'));
ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_target_check;
ALTER TABLE payment_grants ADD  CONSTRAINT payment_grants_target_check CHECK (
    (kind = 'plan'  AND quantity = 1) OR
    (kind = 'match' AND quantity BETWEEN 1 AND 50) OR
    (kind = 'pick'  AND quantity BETWEEN 1 AND 5)
);
COMMENT ON COLUMN payment_grants.kind     IS 'plan=이용권(내용은 grant_id 로 연결된 payment_orders 가 원본), match=매칭권 보유 수, pick=선호 조건 추가 개수';
COMMENT ON COLUMN payment_grants.quantity IS '매칭권 지급(kind=match)의 장수, 선호 조건 추가(kind=pick)의 개수. 이용권 지급은 1';

-- 기존 회원이 가진 선호 조건(기본 1 초과분)을 0원·계좌이체 지급으로 옮긴다.
INSERT INTO payment_grants (member_id, kind, quantity, reason, admin_id, amount, method)
SELECT id, 'pick', pref_pick_limit - 1, '선호 조건 추가(기존 데이터 이전)', NULL, 0, 'bank'
  FROM member_accounts
 WHERE pref_pick_limit > 1;

ALTER TABLE member_accounts DROP COLUMN pref_pick_limit;
