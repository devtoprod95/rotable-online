-- 수동 실행 전용. 무료 전환 후 가격이 바뀌지 않은 상품만 기존 기본 판매가로 되돌린다.
SET search_path TO public_online;

UPDATE ticket_plans
SET price = 5000, updated_at = now()
WHERE unlimited AND price = 0;

UPDATE marketing_platform_prices
SET price = 10000, list_price = 30000, updated_at = now()
WHERE platform = 'frip' AND option_key = 'event-basic' AND price = 0 AND list_price = 0;

COMMENT ON COLUMN ticket_plans.price IS '결제 금액(원). 관리자가 결제 설정에서 고친다. 평생소개권(unlimited)도 이 값이 원본(랜딩·소개권 화면·상세페이지·멘트의 참가비). 0=아직 정하지 않음';
COMMENT ON COLUMN marketing_platform_prices.price IS '판매가(원)';
DELETE FROM schema_migrations WHERE name = '070_free_open_event.sql';
