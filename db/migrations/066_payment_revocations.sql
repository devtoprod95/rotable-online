-- 운영진이 지급한 매칭권·선호 조건 추가분을 되가져온 기록(회수). 환불(payment_refunds)과 달리 돈은 오가지 않는다.
-- 이 표에는 "어느 지급을·몇 개·왜·누가·언제"만 둔다. 지급의 종류(매칭권/선호 조건)와 회원은 payment_purchases 가 원본이라 복사하지 않는다.
-- 보유 매칭권·선호 조건 개수는 저장하지 않고 계산한다: 지급 수량 합계 - 회수 수량 합계(match-tickets.ts, pref-picks.ts).
-- 지급 한 건에 회수는 한 번이다(purchase_id UNIQUE). 소개권(kind=plan)은 회수 대상이 아니라 앱이 막는다.

CREATE TABLE payment_revocations (
    id          BIGSERIAL    PRIMARY KEY,
    purchase_id BIGINT       NOT NULL REFERENCES payment_purchases (id) ON DELETE CASCADE,
    quantity    SMALLINT     NOT NULL,
    reason      VARCHAR(500) NOT NULL,
    admin_id    BIGINT       REFERENCES admin_accounts (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT payment_revocations_purchase_unique UNIQUE (purchase_id),
    CONSTRAINT payment_revocations_quantity_check  CHECK (quantity > 0)
);
CREATE INDEX payment_revocations_created_idx ON payment_revocations (created_at DESC, id DESC);

COMMENT ON TABLE  payment_revocations             IS '매칭권·선호 조건 지급 회수 기록(지급 한 건당 한 번). 보유 수는 지급 합계 - 회수 합계로 계산한다';
COMMENT ON COLUMN payment_revocations.purchase_id IS '회수한 지급(payment_purchases.id). 종류(match/pick)와 회원은 그 지급이 원본이다';
COMMENT ON COLUMN payment_revocations.quantity    IS '회수한 장수·개수. 그 지급의 수량(payment_purchases.quantity) 이하';
COMMENT ON COLUMN payment_revocations.reason      IS '회수 사유(운영진이 입력)';
COMMENT ON COLUMN payment_revocations.admin_id    IS '회수한 관리자. NULL = 삭제된 관리자';
