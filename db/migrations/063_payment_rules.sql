-- 결제 규칙을 DB 에서도 지킨다. 앱 코드를 거치지 않고 SQL 로 고쳐도 어긋나지 않게 한다.
-- 검사는 커밋할 때 한다(DEFERRABLE INITIALLY DEFERRED). 결제와 이용권, 이용권 상태와 환불 기록을 한 트랜잭션에서 차례로 만들어도 된다.
-- 새로 쓰거나 고치는 행만 검사한다. 이미 있는 행은 건드리지 않는다.
--
-- 1) 이용권 종류 = 결제 종류. 소개권 결제 1건에는 소개권 이용권이 정확히 1장.
-- 2) 이용권 상태가 refunded 이면 환불 기록이 있고, 환불 기록이 있으면 refunded 다.
-- 3) 한 결제에서 돌려준 금액 합계 ≤ 받은 금액. 결제 기록 없는 예전 이용권은 0원만 돌려줄 수 있다.
--
-- 매칭권 이용권 수 ≤ 결제 장수는 걸지 않는다. 상대가 사지 않아 돌려받은 매칭권은 행이 그대로 남은 채 다시 쓰여서, 행 수가 장수보다 많을 수 있다.

-- 소개권 결제 1건에 소개권 이용권은 많아야 1장.
CREATE UNIQUE INDEX payment_tickets_plan_purchase_unique ON payment_tickets (purchase_id) WHERE kind = 'plan' AND purchase_id IS NOT NULL;

-- 한 결제에서 돌려준 금액 합계가 받은 금액을 넘지 않는지 본다. purchase_id 가 NULL 이면 그 이용권 하나만 본다.
CREATE FUNCTION payment_check_refund_total(p_purchase_id BIGINT, p_ticket_id BIGINT) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    paid     INTEGER;
    refunded INTEGER;
BEGIN
    IF p_purchase_id IS NULL THEN
        SELECT COALESCE(SUM(amount), 0) INTO refunded FROM payment_refunds WHERE ticket_id = p_ticket_id;
        IF refunded > 0 THEN
            RAISE EXCEPTION '결제 기록이 없는 이용권(%)은 돌려줄 금액이 0원이어야 합니다', p_ticket_id;
        END IF;
        RETURN;
    END IF;

    SELECT amount INTO paid FROM payment_purchases WHERE id = p_purchase_id;
    SELECT COALESCE(SUM(r.amount), 0) INTO refunded
      FROM payment_refunds r JOIN payment_tickets t ON t.id = r.ticket_id
     WHERE t.purchase_id = p_purchase_id;
    IF refunded > COALESCE(paid, 0) THEN
        RAISE EXCEPTION '결제(%)에서 돌려준 금액 %원이 받은 금액 %원보다 많습니다', p_purchase_id, refunded, paid;
    END IF;
END $$;

-- 이용권 검사: 종류가 결제와 같은가, 상태와 환불 기록이 맞는가.
CREATE FUNCTION payment_tickets_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    t         payment_tickets%ROWTYPE;
    p_kind    VARCHAR(5);
    has_refund BOOLEAN;
BEGIN
    SELECT * INTO t FROM payment_tickets WHERE id = NEW.id;
    IF NOT FOUND THEN
        RETURN NULL; -- 같은 트랜잭션에서 지워졌다
    END IF;

    IF t.purchase_id IS NOT NULL THEN
        SELECT kind INTO p_kind FROM payment_purchases WHERE id = t.purchase_id;
        IF p_kind IS DISTINCT FROM t.kind THEN
            RAISE EXCEPTION '이용권(%) 종류 %가 결제(%) 종류 %와 다릅니다', t.id, t.kind, t.purchase_id, p_kind;
        END IF;
    END IF;

    has_refund := EXISTS (SELECT 1 FROM payment_refunds WHERE ticket_id = t.id);
    IF (t.status = 'refunded') <> has_refund THEN
        RAISE EXCEPTION '이용권(%) 상태 %와 환불 기록이 맞지 않습니다', t.id, t.status;
    END IF;

    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER payment_tickets_check
    AFTER INSERT OR UPDATE ON payment_tickets
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION payment_tickets_check();

-- 결제 검사: 소개권 결제에는 이용권이 1장 있어야 하고, 금액을 고쳐도 돌려준 금액보다 작아지면 안 된다.
CREATE FUNCTION payment_purchases_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    p payment_purchases%ROWTYPE;
BEGIN
    SELECT * INTO p FROM payment_purchases WHERE id = NEW.id;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF p.kind = 'plan' AND NOT EXISTS (SELECT 1 FROM payment_tickets WHERE purchase_id = p.id AND kind = 'plan') THEN
        RAISE EXCEPTION '소개권 결제(%)에 소개권 이용권이 없습니다', p.id;
    END IF;

    PERFORM payment_check_refund_total(p.id, NULL);

    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER payment_purchases_check
    AFTER INSERT OR UPDATE ON payment_purchases
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION payment_purchases_check();

-- 환불 검사: 환불한 이용권은 refunded 여야 하고, 돌려준 금액 합계가 받은 금액을 넘지 않아야 한다. 환불 기록을 지우면 이용권도 refunded 가 아니어야 한다.
CREATE FUNCTION payment_refunds_check() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    t_id     BIGINT := CASE WHEN TG_OP = 'DELETE' THEN OLD.ticket_id ELSE NEW.ticket_id END;
    t_status VARCHAR(10);
    t_purchase BIGINT;
BEGIN
    SELECT status, purchase_id INTO t_status, t_purchase FROM payment_tickets WHERE id = t_id;
    IF NOT FOUND THEN
        RETURN NULL; -- 이용권이 지워지면 환불 기록도 함께 지워진다(ON DELETE CASCADE)
    END IF;

    IF (t_status = 'refunded') <> EXISTS (SELECT 1 FROM payment_refunds WHERE ticket_id = t_id) THEN
        RAISE EXCEPTION '이용권(%) 상태 %와 환불 기록이 맞지 않습니다', t_id, t_status;
    END IF;

    PERFORM payment_check_refund_total(t_purchase, t_id);

    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER payment_refunds_check
    AFTER INSERT OR UPDATE OR DELETE ON payment_refunds
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION payment_refunds_check();

