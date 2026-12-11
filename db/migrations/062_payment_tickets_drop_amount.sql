-- 이용권(payment_tickets)의 amount 를 없앤다. 받은 돈의 원본은 결제(payment_purchases.amount) 한 곳이다.
--
-- 결제에서 나온 이용권은 항상 0 이라 지워도 잃는 값이 없다. 남은 것은 결제 기록이 생기기 전 회원이 직접 주문했던 예전 이용권(purchase_id NULL)뿐이다.
-- 1) 예전 소개권 중 금액이 있는 것은 결제 한 건을 만들어 금액을 옮기고 이용권에 연결한다(데이터 이전). 명목은 아래 MARK 로 남겨 down 이 되돌린다.
-- 2) 예전 매칭권은 결제에 연결하면 "보유 매칭권" 계산과 자동 반환 대상이 바뀌어 옮기지 않는다. 금액이 있는 예전 매칭권이 있으면 멈춘다(운영진이 직접 확인한다).
-- 3) amount 컬럼과, 그 컬럼을 쓰던 제약(payment_tickets_purchase_check: 결제에서 나온 이용권은 0원)을 지운다.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM payment_tickets WHERE purchase_id IS NULL AND kind = 'match' AND amount > 0) THEN
        RAISE EXCEPTION '금액이 있는 예전 매칭권 이용권(purchase_id NULL, amount > 0)이 있어 멈춥니다. 어떻게 옮길지 먼저 정해 주세요.';
    END IF;
END $$;

ALTER TABLE payment_tickets DROP CONSTRAINT IF EXISTS payment_tickets_purchase_check;

DO $$
DECLARE
    t RECORD;
    new_id BIGINT;
BEGIN
    FOR t IN SELECT id, member_id, amount, created_at FROM payment_tickets WHERE purchase_id IS NULL AND kind = 'plan' AND amount > 0 ORDER BY id LOOP
        INSERT INTO payment_purchases (member_id, kind, quantity, reason, amount, method, admin_id, created_at)
        VALUES (t.member_id, 'plan', 1, '계좌이체 구매(예전 주문 이전)', t.amount, 'bank', NULL, t.created_at)
        RETURNING id INTO new_id;
        UPDATE payment_tickets SET purchase_id = new_id WHERE id = t.id;
    END LOOP;
END $$;

ALTER TABLE payment_tickets DROP COLUMN amount;
