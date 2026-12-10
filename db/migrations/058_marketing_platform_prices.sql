-- 판매 플랫폼(프립) 상품 옵션의 가격. 상세페이지·안내 멘트가 읽는 가격의 원본이고, 관리자 > 상세페이지 만들기의 "판매 가격" 카드에서 고친다.
-- 옵션의 이름·설명·구성은 코드(FRIP_OPTION_DEFS)가 원본이고, 여기는 option_key 로 연결한 가격만 둔다.
-- 평생소개권 이벤트 옵션은 서비스 안의 참가비(OPEN_EVENT.price)가 원본이라 이 표에 없다.
CREATE TABLE marketing_platform_prices (
    platform   VARCHAR(20) NOT NULL,
    option_key VARCHAR(30) NOT NULL,
    list_price INTEGER     NOT NULL DEFAULT 0 CHECK (list_price >= 0),
    price      INTEGER     NOT NULL DEFAULT 0 CHECK (price >= 0),
    admin_id   BIGINT      REFERENCES admin_accounts (id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (platform, option_key)
);
COMMENT ON TABLE  marketing_platform_prices            IS '판매 플랫폼 상품 옵션 가격(상세페이지·안내 멘트가 읽는다)';
COMMENT ON COLUMN marketing_platform_prices.platform   IS '플랫폼 키(frip)';
COMMENT ON COLUMN marketing_platform_prices.option_key IS '옵션 키. 목록의 원본은 코드 FRIP_OPTION_DEFS: event-basic, plan-basic, plan-standard, plan-premium, match, pick';
COMMENT ON COLUMN marketing_platform_prices.list_price IS '정가(원, 줄 그어 보여 준다). 0 = 정가 없음';
COMMENT ON COLUMN marketing_platform_prices.price      IS '판매가(원)';
COMMENT ON COLUMN marketing_platform_prices.admin_id   IS '마지막으로 고친 관리자. NULL = 처음 값 그대로이거나 그 계정이 지워짐';

INSERT INTO marketing_platform_prices (platform, option_key, list_price, price) VALUES
    ('frip', 'event-basic',   30000, 10000),
    ('frip', 'plan-basic',    25000, 10000),
    ('frip', 'plan-standard', 50000, 16000),
    ('frip', 'plan-premium', 100000, 30000),
    ('frip', 'match',         35000, 10000),
    ('frip', 'pick',              0, 10000);
