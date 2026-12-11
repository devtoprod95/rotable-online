-- 결제 테이블 주석을 짧고 읽기 쉽게 다시 적는다(061 의 긴 주석을 덮어쓴다). 구조·데이터는 바뀌지 않는다.

COMMENT ON TABLE  payment_purchases          IS '결제 1건. 운영진이 입금을 확인하고 넣는다(무료 지급 포함). 매출의 원본';
COMMENT ON COLUMN payment_purchases.kind     IS 'plan=소개권, match=매칭권, pick=선호 조건 추가';
COMMENT ON COLUMN payment_purchases.quantity IS '개수. 매칭권 장수·선호 조건 개수, 소개권은 1';
COMMENT ON COLUMN payment_purchases.reason   IS '명목. 예: 계좌이체 구매, 오픈 이벤트';
COMMENT ON COLUMN payment_purchases.amount   IS '받은 금액(원). 0=무료';
COMMENT ON COLUMN payment_purchases.method   IS '받은 곳. bank=계좌이체, frip=프립, munto=문토';
COMMENT ON COLUMN payment_purchases.admin_id IS '넣은 관리자. NULL=시스템 또는 삭제된 관리자';

COMMENT ON TABLE  payment_tickets                 IS '이용권 1장. 소개권 1장, 또는 매칭 하나에 쓴 매칭권 1장';
COMMENT ON COLUMN payment_tickets.kind            IS 'plan=소개권, match=매칭권';
COMMENT ON COLUMN payment_tickets.plan_id         IS '소개권 종류. 매칭권은 NULL';
COMMENT ON COLUMN payment_tickets.introduction_id IS '매칭권을 쓴 매칭. 소개권은 NULL';
COMMENT ON COLUMN payment_tickets.purchase_id     IS '이 이용권이 나온 결제. NULL=결제 기록 없는 예전 주문';
COMMENT ON COLUMN payment_tickets.profile_count   IS '소개권의 소개 수(결제 때 값으로 고정). 평생소개권·매칭권은 0';
COMMENT ON COLUMN payment_tickets.status          IS 'confirmed=사용 가능, refunded=환불·반환됨';
COMMENT ON COLUMN payment_tickets.confirmed_at    IS '결제 완료 시각';

COMMENT ON TABLE  payment_refunds           IS '환불·반환 1건. 이용권 1장당 최대 1번';
COMMENT ON COLUMN payment_refunds.ticket_id IS '환불한 이용권';
COMMENT ON COLUMN payment_refunds.amount    IS '돌려준 금액(원). 0=이용권만 회수';
COMMENT ON COLUMN payment_refunds.reason    IS '사유';
COMMENT ON COLUMN payment_refunds.admin_id  IS '처리한 관리자. NULL=삭제된 관리자';

COMMENT ON COLUMN payment_fee_rates.method IS '결제수단(payment_purchases.method 와 같은 값)';
