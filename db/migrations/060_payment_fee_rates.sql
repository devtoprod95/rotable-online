-- 판매 플랫폼 수수료율. 결제수단(payment_grants.method)마다 "언제부터 몇 %"를 한 행씩 둔다.
-- 지급의 수수료·정산액은 저장하지 않고 매출 화면이 계산한다: 지급 날짜(한국 시간)에 적용 중인 행(starts_on <= 그날 중 가장 늦은 것)의 비율 × 받은 금액.
-- 비율을 바꾸면 새 시작일로 행을 추가하므로 지난 매출의 정산액은 그대로다. 받은 금액(payment_grants.amount)은 회원이 낸 총액 그대로 둔다.

CREATE TABLE payment_fee_rates (
    id           BIGSERIAL   PRIMARY KEY,
    method       VARCHAR(5)  NOT NULL,
    rate_percent SMALLINT    NOT NULL DEFAULT 0,
    starts_on    DATE        NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT payment_fee_rates_method_check CHECK (method IN ('bank', 'frip', 'munto')),
    CONSTRAINT payment_fee_rates_rate_check   CHECK (rate_percent BETWEEN 0 AND 100),
    CONSTRAINT payment_fee_rates_unique       UNIQUE (method, starts_on)
);
COMMENT ON TABLE  payment_fee_rates              IS '결제수단별 수수료율 이력. 매출 화면이 지급 날짜에 맞는 비율로 수수료·정산액을 계산한다(수수료는 저장하지 않는다)';
COMMENT ON COLUMN payment_fee_rates.method       IS '결제수단(payment_grants.method 와 같은 값): bank=계좌이체, frip=프립, munto=문토';
COMMENT ON COLUMN payment_fee_rates.rate_percent IS '수수료율(%, 0~100). 받은 금액에서 이만큼을 플랫폼이 가져간다';
COMMENT ON COLUMN payment_fee_rates.starts_on    IS '이 비율을 적용하는 첫날(한국 시간). 다음 행의 시작일 전날까지 적용';

INSERT INTO payment_fee_rates (method, rate_percent, starts_on) VALUES
    ('bank',   0, '2025-01-01'),
    ('frip',  20, '2025-01-01'),
    ('munto', 20, '2025-01-01');
