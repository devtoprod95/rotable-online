-- 오픈 이벤트 두 상품만 무료로 전환한다. 일반 Basic 소개권과 이미 지급한 내역은 그대로 둔다.
UPDATE ticket_plans
SET price = 0, updated_at = now()
WHERE unlimited AND price <> 0;

UPDATE marketing_platform_prices
SET price = 0, list_price = 0, updated_at = now()
WHERE platform = 'frip' AND option_key = 'event-basic';

COMMENT ON COLUMN ticket_plans.price IS '결제 금액(원). 0 = 평생소개권(unlimited)은 무료, 그 외에는 미설정';
COMMENT ON COLUMN marketing_platform_prices.price IS '판매가(원). 오픈 이벤트 상품은 0이면 무료';
