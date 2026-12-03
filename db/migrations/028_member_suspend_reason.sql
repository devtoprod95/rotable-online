-- 회원 정지 사유·시각. 정지 여부는 기존 member_accounts.status 가 원본이다(suspended). 이 컬럼들은 사유와 시각만 저장한다.
-- 서로 매칭 희망이 된 뒤 7일 안에 매칭권을 결제하지 않은 회원을 예약 작업(suspend-unpaid-match)이 정지하며 사유를 남긴다.

ALTER TABLE member_accounts ADD COLUMN suspend_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE member_accounts ADD COLUMN suspended_at   TIMESTAMPTZ;

COMMENT ON COLUMN member_accounts.suspend_reason IS '정지 사유(회원 로그인 안내와 관리자 화면에 보인다). 빈 문자열=정지된 적 없음';
COMMENT ON COLUMN member_accounts.suspended_at   IS '정지한 시각. NULL=정지된 적 없음';
