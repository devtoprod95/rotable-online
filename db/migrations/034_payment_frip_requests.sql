-- 프립 구매 방식을 "주문"에서 "구매 요청 + 운영진 지급"으로 바꾼다.
-- 회원이 [프립으로 구매]를 누르면 요청(확인 대기)을 남기고, 운영진이 카카오톡으로 리뷰 인증을 확인해 지급(payment_grants)하면 완료된다.
-- 프립의 가격·옵션은 프립 사이트가 원본이라 이 서비스에는 링크(payment_settings.frip_url)만 남긴다.

-- 1) 033 에서 만든 프립 주문용 컬럼 제거(프립 주문은 만들지 않는다).
ALTER TABLE payment_orders DROP CONSTRAINT payment_orders_method_check;
ALTER TABLE payment_orders DROP COLUMN method;
ALTER TABLE ticket_plans DROP CONSTRAINT ticket_plans_frip_price_check;
ALTER TABLE ticket_plans DROP COLUMN frip_price;
ALTER TABLE payment_settings DROP CONSTRAINT payment_settings_frip_price_check;
ALTER TABLE payment_settings DROP COLUMN frip_match_price;
ALTER TABLE payment_settings DROP COLUMN frip_pick_price;
COMMENT ON COLUMN payment_settings.frip_url IS '프립 구매 링크(이용권·매칭권 공통). 빈 문자열이면 프립 구매 버튼을 보여 주지 않는다';

-- 2) 프립 구매 요청. 확인 대기 = grant_id 와 cancelled_at 이 모두 NULL. 같은 회원·종류의 대기 요청은 하나만 둔다(다시 누르면 내용을 바꾼다).
CREATE TABLE payment_frip_requests (
    id           BIGSERIAL   PRIMARY KEY,
    member_id    BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    kind         VARCHAR(5)  NOT NULL,
    plan_id      BIGINT      REFERENCES ticket_plans (id)    ON DELETE RESTRICT,
    pick_count   SMALLINT    NOT NULL DEFAULT 0,
    grant_id     BIGINT      REFERENCES payment_grants (id)  ON DELETE SET NULL,
    cancelled_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT payment_frip_requests_kind_check   CHECK (kind IN ('plan', 'match')),
    CONSTRAINT payment_frip_requests_target_check CHECK (
        (kind = 'plan'  AND plan_id IS NOT NULL) OR
        (kind = 'match' AND plan_id IS NULL AND pick_count = 0)
    )
);
CREATE UNIQUE INDEX payment_frip_requests_open_unique ON payment_frip_requests (member_id, kind) WHERE grant_id IS NULL AND cancelled_at IS NULL;
CREATE INDEX payment_frip_requests_created_idx ON payment_frip_requests (created_at DESC, id DESC);
COMMENT ON TABLE  payment_frip_requests              IS '프립 구매 요청(확인 대기). 운영진이 같은 종류를 지급하면 grant_id 가 채워져 완료된다';
COMMENT ON COLUMN payment_frip_requests.kind         IS 'plan=이용권, match=매칭권(1장)';
COMMENT ON COLUMN payment_frip_requests.plan_id      IS '이용권 요청(kind=plan)의 이용권. 매칭권 요청은 NULL';
COMMENT ON COLUMN payment_frip_requests.pick_count   IS '이용권 요청과 함께 고른 선호 조건 추가 개수. 매칭권 요청은 0';
COMMENT ON COLUMN payment_frip_requests.grant_id     IS '이 요청을 완료한 운영진 지급. NULL=아직 지급 전(취소되지 않았다면 확인 대기)';
COMMENT ON COLUMN payment_frip_requests.cancelled_at IS '회원이 취소한 시각. NULL=취소하지 않음';

-- 3) 소개 수 조정(match_quota_adjustments)은 이용권 지급으로 대신하므로 없앤다. 소개 수는 결제 완료된 이용권 주문의 합으로만 계산한다.
DROP TABLE IF EXISTS match_quota_adjustments; -- 운영 DB 는 032 에서 이미 지웠을 수 있다
