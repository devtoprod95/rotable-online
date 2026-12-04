-- 결제 방법에 프립(frip.co.kr)을 더한다. 계좌이체(bank)는 그대로이고, 프립 주문은 회원이 프립에서 구매하고 리뷰를 카카오톡으로 인증하면 운영진이 완료 처리한다.
-- 프립 가격은 계좌이체 가격과 따로 둔다(0 = 프립으로는 살 수 없음). 주문 금액(amount)은 고른 방법의 가격 스냅샷이다.

ALTER TABLE payment_orders ADD COLUMN method VARCHAR(4) NOT NULL DEFAULT 'bank';
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_method_check CHECK (method IN ('bank', 'frip'));
COMMENT ON COLUMN payment_orders.method IS '결제 방법. bank=계좌이체(입금 확인), frip=프립 구매(리뷰 인증 확인). 운영진 지급 주문(grant_id)은 bank';

ALTER TABLE ticket_plans ADD COLUMN frip_price INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ticket_plans ADD CONSTRAINT ticket_plans_frip_price_check CHECK (frip_price >= 0);
COMMENT ON COLUMN ticket_plans.frip_price IS '프립으로 구매할 때의 이용권 가격(원). 0=프립으로는 살 수 없음';

ALTER TABLE payment_settings ADD COLUMN frip_url VARCHAR(300) NOT NULL DEFAULT 'https://www.frip.co.kr/products/193812';
ALTER TABLE payment_settings ADD COLUMN frip_match_price INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payment_settings ADD COLUMN frip_pick_price INTEGER NOT NULL DEFAULT 0;
ALTER TABLE payment_settings ADD CONSTRAINT payment_settings_frip_price_check CHECK (frip_match_price >= 0 AND frip_pick_price >= 0);
COMMENT ON COLUMN payment_settings.frip_url IS '프립 구매 링크(이용권·매칭권 공통)';
COMMENT ON COLUMN payment_settings.frip_match_price IS '프립으로 구매할 때의 매칭권 가격(원). 0=프립으로는 살 수 없음';
COMMENT ON COLUMN payment_settings.frip_pick_price IS '프립으로 이용권을 살 때 선호 조건 1개 추가 가격(원). 0=프립으로는 추가할 수 없음';
