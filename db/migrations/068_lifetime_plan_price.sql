-- 평생소개권 가격의 원본을 코드 상수(LIFETIME_PRICE)에서 DB ticket_plans.price(unlimited 행)로 옮긴다.
-- 그동안 이 행의 price 는 0 이었고 코드가 5,000원을 썼다. 같은 값을 채워 화면에 보이는 가격은 그대로다. 이후에는 관리자 결제 설정에서 고친다.
UPDATE ticket_plans SET price = 5000 WHERE unlimited AND price = 0;

COMMENT ON COLUMN ticket_plans.price IS '결제 금액(원). 관리자가 결제 설정에서 고친다. 평생소개권(unlimited)도 이 값이 원본(랜딩·소개권 화면·상세페이지·멘트의 참가비). 0=아직 정하지 않음';
