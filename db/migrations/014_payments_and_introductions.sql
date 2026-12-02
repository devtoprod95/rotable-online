-- 이용권(소개 수 단계)·매칭권 결제(계좌이체)·소개를 저장한다.
-- 새 도메인 prefix: ticket_(이용권 종류), payment_(결제 설정·주문), match_(소개와 응답).
--
-- 단일 저장 원칙
--  - 회원이 받을 수 있는 소개 수(잔여)는 저장하지 않는다. 입금 확인된 이용권 주문의 profile_count 합계에서 match_introductions 건수를 뺀 값으로 계산한다.
--  - 이용권 이름·소개 수·현재 가격은 ticket_plans 한 곳. 주문에는 그 시점의 금액(amount)·소개 수(profile_count)만 남긴다(가격이 바뀌어도 이미 낸 금액은 그대로여야 해서 스냅샷이다).
--  - 서로 OK 여부는 저장하지 않는다. 양쪽의 match_introductions.response 가 둘 다 'ok' 인가로 판정한다.

CREATE TABLE ticket_plans (
    id            BIGSERIAL   PRIMARY KEY,
    name          VARCHAR(20) NOT NULL UNIQUE,
    profile_count SMALLINT    NOT NULL,
    price         INTEGER     NOT NULL DEFAULT 0,
    sort_order    SMALLINT    NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ticket_plans_count_check CHECK (profile_count > 0),
    CONSTRAINT ticket_plans_price_check CHECK (price >= 0)
);
COMMENT ON TABLE  ticket_plans               IS '이용권 종류. 운영진이 소개해 드리는 프로필 수에 따라 3단계';
COMMENT ON COLUMN ticket_plans.profile_count IS '이 이용권으로 소개받을 수 있는 프로필 수';
COMMENT ON COLUMN ticket_plans.price         IS '결제 금액(원). 관리자가 설정. 0=아직 정하지 않음';

INSERT INTO ticket_plans (name, profile_count, sort_order) VALUES
    ('Basic',     8, 1),
    ('Standard', 16, 2),
    ('Premium',  32, 3);

-- 결제 설정은 한 행만 둔다(id 가 항상 1).
CREATE TABLE payment_settings (
    id                 SMALLINT    PRIMARY KEY DEFAULT 1,
    match_ticket_price INTEGER     NOT NULL DEFAULT 0,
    bank_name          VARCHAR(30) NOT NULL DEFAULT '',
    bank_account       VARCHAR(40) NOT NULL DEFAULT '',
    bank_holder        VARCHAR(30) NOT NULL DEFAULT '',
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT payment_settings_single_row CHECK (id = 1),
    CONSTRAINT payment_settings_price_check CHECK (match_ticket_price >= 0)
);
COMMENT ON TABLE  payment_settings                    IS '계좌이체 결제 설정(한 행)';
COMMENT ON COLUMN payment_settings.match_ticket_price IS '매칭권 가격(원). 관리자가 설정. 0=아직 정하지 않음';
COMMENT ON COLUMN payment_settings.bank_name          IS '입금 은행. 빈 문자열=아직 정하지 않음';
COMMENT ON COLUMN payment_settings.bank_account       IS '입금 계좌번호. 빈 문자열=아직 정하지 않음';
COMMENT ON COLUMN payment_settings.bank_holder        IS '예금주. 빈 문자열=아직 정하지 않음';

INSERT INTO payment_settings (id) VALUES (1);

-- 소개: member_id 회원에게 target_id 회원을 소개한 1건. 운영진이 직접 만든다.
CREATE TABLE match_introductions (
    id           BIGSERIAL   PRIMARY KEY,
    member_id    BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    target_id    BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    response     VARCHAR(5)  NOT NULL DEFAULT 'none',
    responded_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT match_introductions_response_check CHECK (response IN ('none', 'ok', 'pass')),
    CONSTRAINT match_introductions_self_check     CHECK (member_id <> target_id),
    CONSTRAINT match_introductions_pair_unique    UNIQUE (member_id, target_id)
);
CREATE INDEX match_introductions_target_idx ON match_introductions (target_id);
COMMENT ON TABLE  match_introductions              IS '소개 1건(member_id 회원이 target_id 회원을 소개받음). 소개받은 수가 이용권 사용량이다';
COMMENT ON COLUMN match_introductions.response     IS 'none=아직 답하지 않음, ok=OK, pass=패스. 상대가 먼저 OK 하면 나를 선택한 분으로 알려 준다';
COMMENT ON COLUMN match_introductions.responded_at IS '답한 시각. NULL=아직 답하지 않음';

-- 결제 주문(계좌이체). kind=plan 은 이용권, kind=match 는 매칭권.
-- 매칭권(match)의 introduction_id 는 "나를 먼저 선택한 쪽"의 소개 행(member_id=상대, target_id=나)이다. 서로 OK 한 경우도 같다.
CREATE TABLE payment_orders (
    id              BIGSERIAL   PRIMARY KEY,
    member_id       BIGINT      NOT NULL REFERENCES member_accounts (id)     ON DELETE CASCADE,
    kind            VARCHAR(5)  NOT NULL,
    plan_id         BIGINT      REFERENCES ticket_plans (id)                 ON DELETE RESTRICT,
    introduction_id BIGINT      REFERENCES match_introductions (id)          ON DELETE RESTRICT,
    profile_count   SMALLINT    NOT NULL DEFAULT 0,
    amount          INTEGER     NOT NULL,
    status          VARCHAR(10) NOT NULL DEFAULT 'waiting',
    reported_at     TIMESTAMPTZ,
    confirmed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT payment_orders_kind_check   CHECK (kind IN ('plan', 'match')),
    CONSTRAINT payment_orders_status_check CHECK (status IN ('waiting', 'reported', 'confirmed', 'cancelled')),
    CONSTRAINT payment_orders_target_check CHECK (
        (kind = 'plan'  AND plan_id IS NOT NULL AND introduction_id IS NULL) OR
        (kind = 'match' AND plan_id IS NULL     AND introduction_id IS NOT NULL)
    ),
    CONSTRAINT payment_orders_amount_check CHECK (amount >= 0)
);
-- 같은 매칭권을 취소되지 않은 주문으로 두 번 만들지 못하게 한다.
CREATE UNIQUE INDEX payment_orders_match_unique ON payment_orders (member_id, introduction_id) WHERE kind = 'match' AND status <> 'cancelled';
CREATE INDEX payment_orders_member_idx ON payment_orders (member_id);
CREATE INDEX payment_orders_status_idx ON payment_orders (status);
COMMENT ON TABLE  payment_orders                 IS '결제 주문(계좌이체). 회원이 주문하고 입금 완료를 누르면 운영진이 입금을 확인한다';
COMMENT ON COLUMN payment_orders.kind            IS 'plan=이용권, match=매칭권';
COMMENT ON COLUMN payment_orders.plan_id         IS '이용권 주문(kind=plan)의 이용권. 매칭권 주문은 NULL';
COMMENT ON COLUMN payment_orders.introduction_id IS '매칭권 주문(kind=match)의 소개 행(상대가 나를 먼저 선택한 행). 이용권 주문은 NULL';
COMMENT ON COLUMN payment_orders.profile_count   IS '이용권 주문 시점의 소개 수 스냅샷(원본 ticket_plans). 매칭권 주문은 0';
COMMENT ON COLUMN payment_orders.amount          IS '주문 시점의 결제 금액(원) 스냅샷(원본 ticket_plans.price / payment_settings.match_ticket_price)';
COMMENT ON COLUMN payment_orders.status          IS 'waiting=입금 대기, reported=회원이 입금 완료를 누름, confirmed=운영진이 입금 확인, cancelled=취소';
COMMENT ON COLUMN payment_orders.reported_at     IS '회원이 입금 완료를 누른 시각. NULL=아직 누르지 않음';
COMMENT ON COLUMN payment_orders.confirmed_at    IS '운영진이 입금을 확인한 시각. NULL=아직 확인 전';
