-- 결제 테이블 이름을 실제 역할에 맞게 바꾸고, 주석을 다시 적는다. 데이터는 옮기지 않는다(이름·주석만 바뀐다).
--
-- 예전 이름은 회원이 직접 주문·입금하던 때의 것이라 지금 역할과 반대로 읽혔다.
--   payment_grants  → payment_purchases : 결제 한 건(누가·언제·얼마·어디서 냈고 누가 확인했나). 받은 돈의 원본
--   payment_orders  → payment_tickets   : 이용권 한 장(소개권 1장, 또는 매칭 하나에 쓴 매칭권 1장). 결제 한 건이 여러 장으로 나뉠 수 있다
--   payment_orders.grant_id   → payment_tickets.purchase_id
--   payment_refunds.order_id  → payment_refunds.ticket_id
-- 제약·인덱스·시퀀스 이름도 새 테이블 이름으로 바꾼다(예전 이름이 남으면 오류 메시지·쿼리 계획에서 헷갈린다).

ALTER TABLE payment_grants RENAME TO payment_purchases;
ALTER TABLE payment_orders RENAME TO payment_tickets;
ALTER TABLE payment_tickets RENAME COLUMN grant_id TO purchase_id;
ALTER TABLE payment_refunds RENAME COLUMN order_id TO ticket_id;

-- 제약·인덱스·시퀀스 이름 바꾸기. 마이그레이션마다 붙은 이름이 달라 카탈로그에서 찾아 바꾼다.
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT c.conrelid::regclass::text AS tbl, c.conname AS old_name,
               replace(replace(replace(replace(c.conname, 'payment_grants', 'payment_purchases'), 'payment_orders', 'payment_tickets'), '_grant_', '_purchase_'), 'payment_refunds_order_id', 'payment_refunds_ticket_id') AS new_name
          FROM pg_constraint c
          JOIN pg_namespace n ON n.oid = c.connamespace
         WHERE n.nspname = current_schema()
           AND c.conrelid::regclass::text IN ('payment_purchases', 'payment_tickets', 'payment_refunds')
    LOOP
        IF r.old_name <> r.new_name THEN
            EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', r.tbl, r.old_name, r.new_name);
        END IF;
    END LOOP;

    -- 제약에 딸리지 않은 인덱스(일반 인덱스). 제약 인덱스(PK·UNIQUE)는 위에서 이름이 함께 바뀌었다.
    FOR r IN
        SELECT i.relname AS old_name,
               replace(replace(replace(i.relname, 'payment_grants', 'payment_purchases'), 'payment_orders', 'payment_tickets'), '_grant_', '_purchase_') AS new_name
          FROM pg_class i
          JOIN pg_namespace n ON n.oid = i.relnamespace
         WHERE n.nspname = current_schema() AND i.relkind = 'i'
           AND (i.relname LIKE 'payment\_grants%' OR i.relname LIKE 'payment\_orders%')
    LOOP
        IF r.old_name <> r.new_name THEN
            EXECUTE format('ALTER INDEX %I RENAME TO %I', r.old_name, r.new_name);
        END IF;
    END LOOP;
END $$;

ALTER SEQUENCE payment_grants_id_seq RENAME TO payment_purchases_id_seq;
ALTER SEQUENCE payment_orders_id_seq RENAME TO payment_tickets_id_seq;

-- ───────────── 결제(payment_purchases) ─────────────
COMMENT ON TABLE  payment_purchases          IS '결제 한 건. 운영진이 입금·구매(계좌이체·프립·문토)를 확인하고 넣은 기록이다. 0원 무료 지급(이벤트 등)도 한 건으로 남는다. 받은 돈의 원본이고 매출·결제 관리 화면이 이 표를 읽는다. 소개권·매칭권은 이용권(payment_tickets)으로 나뉘고, 선호 조건 추가는 이용권 없이 quantity 만 남는다';
COMMENT ON COLUMN payment_purchases.kind     IS '무엇을 샀나: plan=소개권(어떤 소개권인지는 연결된 payment_tickets.plan_id), match=매칭권, pick=선호 조건 추가';
COMMENT ON COLUMN payment_purchases.quantity IS '몇 개를 샀나: 매칭권 장수, 선호 조건 추가 개수. 소개권은 1. 남은 매칭권 = 이 값 합계 - 쓴 매칭권 이용권 수(저장하지 않고 계산)';
COMMENT ON COLUMN payment_purchases.reason   IS '명목(회원 주문 내역에 보인다). 예: 계좌이체 구매, 프립 구매, 오픈 이벤트';
COMMENT ON COLUMN payment_purchases.amount   IS '받은 금액(원). 매출의 원본. 0 = 무료로 준 것. 환불한 금액은 빼지 않고 payment_refunds.amount 에 따로 남는다';
COMMENT ON COLUMN payment_purchases.method   IS '어디서 받았나: bank=계좌이체, frip=프립, munto=문토. 무료 여부는 amount=0 으로 본다. 수수료율은 payment_fee_rates 에서 이 값으로 찾는다';
COMMENT ON COLUMN payment_purchases.admin_id IS '확인하고 넣은 관리자. NULL = 시스템이 넣었거나(이벤트 등) 그 관리자 계정이 지워짐';

-- ───────────── 이용권(payment_tickets) ─────────────
COMMENT ON TABLE  payment_tickets                 IS '이용권 한 장. 소개권은 결제할 때 한 장이 생기고 소개를 받으며 조금씩 쓴다. 매칭권은 서로 매칭 희망이 되어 쓸 때 한 장이 생긴다. 받은 돈은 여기 없고 결제(payment_purchases)에 있다. 환불·반환도 이 한 장 단위로 한다(payment_refunds)';
COMMENT ON COLUMN payment_tickets.kind            IS 'plan=소개권, match=매칭권';
COMMENT ON COLUMN payment_tickets.plan_id         IS '소개권이면 어떤 소개권인지(ticket_plans). 매칭권은 NULL';
COMMENT ON COLUMN payment_tickets.introduction_id IS '매칭권이면 어느 매칭에 썼는지(상대가 나를 매칭 희망한 match_introductions 행). 소개권은 NULL';
COMMENT ON COLUMN payment_tickets.purchase_id     IS '이 이용권이 나온 결제(payment_purchases). NULL = 결제 기록 없이 만든 예전 직접 주문';
COMMENT ON COLUMN payment_tickets.profile_count   IS '소개권의 소개 수. 결제할 때의 소개권 구성을 고정해 둔 값(ticket_plans 를 나중에 바꿔도 이미 산 소개권은 그대로). 남은 소개 수 = 이 값 합계 - 받은 소개 수(계산). 평생소개권과 매칭권은 0';
COMMENT ON COLUMN payment_tickets.amount          IS '쓰지 않는 값. 결제 기록이 생기기 전 예전 직접 주문의 금액만 남아 있고, 결제에서 나온 이용권은 항상 0 이다. 받은 돈의 원본은 payment_purchases.amount';
COMMENT ON COLUMN payment_tickets.status          IS 'confirmed=쓸 수 있음(결제 완료), refunded=환불·반환함(사유·돌려준 금액은 payment_refunds). 환불한 소개권은 소개 수에서 빠지고, 환불한 매칭권은 남은 매칭권으로 돌아온다';
COMMENT ON COLUMN payment_tickets.confirmed_at    IS '결제 완료 시각. NULL = 예전 입금 대기 주문(지금은 만들지 않는다)';

-- ───────────── 환불(payment_refunds) ─────────────
COMMENT ON TABLE  payment_refunds           IS '환불·반환 기록. 이용권 한 장에 최대 한 번. 누가·언제·왜·얼마를 돌려줬는지만 둔다. 환불하면 이용권 상태(payment_tickets.status)가 refunded 로 같이 바뀐다';
COMMENT ON COLUMN payment_refunds.ticket_id IS '환불·반환한 이용권(payment_tickets)';
COMMENT ON COLUMN payment_refunds.amount    IS '실제로 돌려준 금액(원). 0 = 돈은 돌려주지 않고 이용권만 회수함(잘못 지급 등). 매출의 환불 합계가 이 값이다. 같은 결제에서 돌려준 합계는 받은 금액(payment_purchases.amount)을 넘지 않는다';
COMMENT ON COLUMN payment_refunds.reason    IS '환불·반환 사유(운영진 입력)';
COMMENT ON COLUMN payment_refunds.admin_id  IS '처리한 관리자. NULL = 그 관리자 계정이 지워짐';

-- 수수료율 주석의 테이블 이름도 바꾼다.
COMMENT ON COLUMN payment_fee_rates.method IS '결제수단(payment_purchases.method 와 같은 값): bank=계좌이체, frip=프립, munto=문토';
