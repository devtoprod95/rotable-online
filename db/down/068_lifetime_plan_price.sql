-- 068_lifetime_plan_price.sql 되돌리기. 수동 실행 전용. 평생소개권 가격을 예전처럼 0 으로 돌린다(코드도 068 이전으로 되돌려야 한다).
SET search_path TO public_online;

UPDATE ticket_plans SET price = 0 WHERE unlimited;
COMMENT ON COLUMN ticket_plans.price IS '결제 금액(원). 관리자가 설정. 0=아직 정하지 않음';
DELETE FROM schema_migrations WHERE name = '068_lifetime_plan_price.sql';
