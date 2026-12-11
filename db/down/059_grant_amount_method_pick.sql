-- 059_grant_amount_method_pick.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다.
-- 금액·결제수단은 사라지고, pick 지급 합계는 member_accounts.pref_pick_limit(기본 1 + 합계, 최대 6)로 돌아간다.
SET search_path TO public_online;

ALTER TABLE member_accounts ADD COLUMN pref_pick_limit SMALLINT NOT NULL DEFAULT 1;
UPDATE member_accounts a
   SET pref_pick_limit = LEAST(6, 1 + COALESCE((SELECT SUM(g.quantity) FROM payment_grants g WHERE g.member_id = a.id AND g.kind = 'pick'), 0));
ALTER TABLE member_accounts ADD CONSTRAINT member_accounts_pref_pick_limit_check CHECK (pref_pick_limit BETWEEN 1 AND 6);
COMMENT ON COLUMN member_accounts.pref_pick_limit IS '회원이 가진 중요 조건 개수(기본 1, 최대 6). 영구적으로 쓰고, 따로 결제받으면 운영진이 회원 상세에서 바꾼다. 이용권과는 관계없다';

DELETE FROM payment_grants WHERE kind = 'pick';

ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_target_check;
ALTER TABLE payment_grants ADD  CONSTRAINT payment_grants_target_check CHECK (kind = 'match' OR quantity = 1);
ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_kind_check;
ALTER TABLE payment_grants ADD  CONSTRAINT payment_grants_kind_check CHECK (kind IN ('plan', 'match'));
COMMENT ON COLUMN payment_grants.kind     IS 'plan=이용권(내용은 grant_id 로 연결된 payment_orders 가 원본), match=매칭권 보유 수';
COMMENT ON COLUMN payment_grants.quantity IS '매칭권 지급(kind=match)의 장수. 이용권 지급은 1';

ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_method_check;
ALTER TABLE payment_grants DROP CONSTRAINT payment_grants_amount_check;
ALTER TABLE payment_grants DROP COLUMN method;
ALTER TABLE payment_grants DROP COLUMN amount;

DELETE FROM schema_migrations WHERE name = '059_grant_amount_method_pick.sql';
