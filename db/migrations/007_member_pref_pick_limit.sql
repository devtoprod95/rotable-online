-- 운영진이 가입을 승인하면서 정하는 "선호 조건 최대 수". 회원은 이 개수 안에서 홈에서 선호 조건을 고른다.
-- 승인 여부는 기존 member_accounts.status(pending → active)가 원본이다. 이 컬럼은 개수만 저장한다.

ALTER TABLE member_accounts ADD COLUMN pref_pick_limit SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE member_accounts ADD COLUMN approved_at      TIMESTAMPTZ;

COMMENT ON COLUMN member_accounts.pref_pick_limit IS '회원이 고를 수 있는 선호 조건 최대 수. 0=아직 정하지 않음(승인 전). 승인할 때 운영진이 정한다';
COMMENT ON COLUMN member_accounts.approved_at     IS '운영진이 가입을 승인한 시각. NULL=아직 승인 전(심사대기). 가짜 날짜로 대신하지 않는다';
