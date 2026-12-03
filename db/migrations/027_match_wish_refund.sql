-- 매칭 희망(서로 매칭 희망)·매칭권 미구매 제한·매칭권 환불.
--
-- 1) 소개 행의 출처. "나를 선택한 분"에게 회원이 직접 매칭 희망/패스로 답하면 운영진 소개 없이 회원→상대 행이 생긴다.
--    이 행은 운영진이 소개한 것이 아니라서 소개 수(이용권)에서 빼지 않는다.
ALTER TABLE match_introductions ADD COLUMN source VARCHAR(10) NOT NULL DEFAULT 'admin';
ALTER TABLE match_introductions ADD CONSTRAINT match_introductions_source_check CHECK (source IN ('admin', 'reply'));
COMMENT ON COLUMN match_introductions.source IS 'admin=운영진이 소개함(소개 수 차감), reply=나를 선택한 분에게 회원이 직접 답함(소개 수 차감 안 함)';

-- 2) 주문 상태에 환불 완료(refunded)를 더한다. 매칭권은 양쪽이 모두 사야 연결되고, 상대의 귀책으로 연결되지 못하면 결제한 쪽에 환불한다.
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_status_check;
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_status_check CHECK (status IN ('waiting', 'reported', 'confirmed', 'cancelled', 'refunded'));
COMMENT ON COLUMN payment_orders.status IS 'waiting=입금 대기, reported=회원이 입금 완료를 누름, confirmed=운영진이 입금 확인, cancelled=취소, refunded=환불 완료(payment_refunds 에 사유)';

-- 3) 환불 기록. 주문 하나에 환불 하나. 실제 송금은 운영진이 하고 여기에는 처리 기록만 남긴다.
CREATE TABLE payment_refunds (
    id         BIGSERIAL    PRIMARY KEY,
    order_id   BIGINT       NOT NULL UNIQUE REFERENCES payment_orders (id) ON DELETE CASCADE,
    amount     INTEGER      NOT NULL,
    reason     VARCHAR(500) NOT NULL,
    admin_id   BIGINT       REFERENCES admin_accounts (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT payment_refunds_amount_check CHECK (amount >= 0)
);
CREATE INDEX payment_refunds_created_idx ON payment_refunds (created_at DESC, id DESC);
COMMENT ON TABLE  payment_refunds          IS '매칭권 환불 기록. 환불하면 주문 상태도 refunded 로 바뀐다(상태의 원본은 payment_orders.status, 사유·처리자의 원본은 이 표)';
COMMENT ON COLUMN payment_refunds.amount   IS '환불한 금액(원)';
COMMENT ON COLUMN payment_refunds.reason   IS '환불 사유(운영진 입력)';
COMMENT ON COLUMN payment_refunds.admin_id IS '처리한 관리자. NULL=그 관리자 계정이 지워짐';
