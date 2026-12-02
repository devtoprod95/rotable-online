-- 가입 심사 결과에 "거절"을 추가한다. 거절 사유는 회원도 볼 수 있다.
-- 거절 여부는 기존 member_accounts.status 가 원본이다(rejected). 이 컬럼들은 사유와 시각만 저장한다.

ALTER TABLE member_accounts DROP CONSTRAINT member_accounts_status_check;
ALTER TABLE member_accounts ADD CONSTRAINT member_accounts_status_check CHECK (status IN ('pending', 'active', 'rejected', 'suspended'));

ALTER TABLE member_accounts ADD COLUMN reject_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE member_accounts ADD COLUMN rejected_at   TIMESTAMPTZ;

COMMENT ON COLUMN member_accounts.status        IS 'pending=심사대기, active=소개 대상, rejected=가입 거절(사유는 reject_reason), suspended=정지';
COMMENT ON COLUMN member_accounts.reject_reason IS '운영진이 입력한 가입 거절 사유(회원에게 보인다). 빈 문자열=거절된 적 없음';
COMMENT ON COLUMN member_accounts.rejected_at   IS '가입을 거절한 시각. NULL=거절된 적 없음';
