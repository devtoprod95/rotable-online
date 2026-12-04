-- 운영진 직접 지급(이용권·선호 조건 개수·매칭권 보유 수).
--
-- 지급 한 건 = payment_grants 한 행. 지급한 사실·명목·지급한 관리자의 원본은 이 표 한 곳이다.
-- - 이용권(kind=plan): 지급하면 0원·결제 완료 주문(payment_orders.grant_id 로 이 행을 가리킴)을 함께 만든다. 소개 수·선호 조건 개수는 기존처럼 주문으로 계산한다.
-- - 매칭권(kind=match): quantity 장을 "보유"한다. 보유 수는 저장하지 않고 계산한다(지급 수 합계 - 보유분으로 처리된 결제 완료 매칭권 주문 수).
--   서로 매칭 희망이 되면 보유분 한 장을 써서 0원·결제 완료 매칭권 주문을 만든다(grant_id 로 어느 지급분인지 남긴다).
-- 오픈 기념 이벤트(승인할 때 첫 이용권 무료)도 같은 지급이다(admin_id NULL). 예전의 0원 이용권 주문은 아래에서 지급으로 옮긴다.

CREATE TABLE payment_grants (
    id         BIGSERIAL    PRIMARY KEY,
    member_id  BIGINT       NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    kind       VARCHAR(5)   NOT NULL,
    plan_id    BIGINT       REFERENCES ticket_plans (id)    ON DELETE RESTRICT,
    pick_count SMALLINT     NOT NULL DEFAULT 0,
    quantity   SMALLINT     NOT NULL DEFAULT 1,
    reason     VARCHAR(100) NOT NULL,
    admin_id   BIGINT       REFERENCES admin_accounts (id)  ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT payment_grants_kind_check     CHECK (kind IN ('plan', 'match')),
    CONSTRAINT payment_grants_quantity_check CHECK (quantity BETWEEN 1 AND 50),
    CONSTRAINT payment_grants_pick_check     CHECK (pick_count BETWEEN 0 AND 10),
    CONSTRAINT payment_grants_target_check   CHECK (
        (kind = 'plan'  AND plan_id IS NOT NULL AND quantity = 1) OR
        (kind = 'match' AND plan_id IS NULL     AND pick_count = 0)
    )
);
CREATE INDEX payment_grants_member_idx  ON payment_grants (member_id, id DESC);
CREATE INDEX payment_grants_created_idx ON payment_grants (created_at DESC, id DESC);
COMMENT ON TABLE  payment_grants            IS '운영진 직접 지급(이용권+선호 조건 개수, 매칭권 보유 수). 지급 사실·명목의 원본';
COMMENT ON COLUMN payment_grants.kind       IS 'plan=이용권(선호 조건 개수 포함), match=매칭권 보유 수';
COMMENT ON COLUMN payment_grants.plan_id    IS '이용권 지급(kind=plan)의 이용권. 매칭권 지급은 NULL';
COMMENT ON COLUMN payment_grants.pick_count IS '이용권 지급과 함께 주는 선호 조건 추가 개수(기본 개수 외). 매칭권 지급은 0';
COMMENT ON COLUMN payment_grants.quantity   IS '매칭권 지급(kind=match)의 장수. 이용권 지급은 1';
COMMENT ON COLUMN payment_grants.reason     IS '지급 명목(회원이 주문 화면에서 본다). 정해진 항목 또는 운영진이 직접 입력한 문구';
COMMENT ON COLUMN payment_grants.admin_id   IS '지급한 관리자. NULL=시스템(오픈 기념 이벤트 등) 또는 그 관리자 계정이 지워짐';

-- 주문이 어느 지급에서 나왔는지. 회원이 직접 산 주문은 NULL.
ALTER TABLE payment_orders ADD COLUMN grant_id BIGINT REFERENCES payment_grants (id) ON DELETE RESTRICT;
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_grant_check CHECK (grant_id IS NULL OR amount = 0);
CREATE INDEX payment_orders_grant_idx ON payment_orders (grant_id) WHERE grant_id IS NOT NULL;
COMMENT ON COLUMN payment_orders.grant_id IS '이 주문이 나온 운영진 지급(payment_grants). NULL=회원이 직접 구매한 주문. 지급 주문은 금액 0·결제 완료. 매칭권은 보유분을 쓴 주문';

-- 예전 오픈 기념 이벤트(0원 이용권 주문)를 지급으로 옮긴다.
DO $$
DECLARE
    r   RECORD;
    gid BIGINT;
BEGIN
    FOR r IN SELECT id, member_id, plan_id, pick_count, created_at FROM payment_orders WHERE kind = 'plan' AND amount = 0 ORDER BY id LOOP
        INSERT INTO payment_grants (member_id, kind, plan_id, pick_count, quantity, reason, admin_id, created_at)
        VALUES (r.member_id, 'plan', r.plan_id, r.pick_count, 1, '오픈 기념 이벤트', NULL, r.created_at)
        RETURNING id INTO gid;

        UPDATE payment_orders SET grant_id = gid WHERE id = r.id;
    END LOOP;
END $$;

-- 소개 수 조정(match_quota_adjustments)은 이용권 지급으로 대신하므로 없앤다. 소개 수는 결제 완료된 이용권 주문의 합으로만 계산한다.
DROP TABLE match_quota_adjustments;
