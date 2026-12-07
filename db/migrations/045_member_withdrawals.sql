-- 탈퇴 회원 분리 보관. 탈퇴하면 프로필(member_profiles)을 지우고 계정의 휴대폰 번호를 w+id 로 바꿔(같은 번호로 재가입 가능) 회원 데이터에서 빼고,
-- 결제·분쟁 기록을 확인하는 데 필요한 이름·휴대폰 번호만 이 테이블로 옮긴다(복사가 아니라 이동: 원본은 탈퇴 때 지워진다).
-- 주문(payment_orders)·지급(payment_grants)은 지우지 않고 계정 행(member_accounts, status=withdrawn)에 연결된 채 남는다.
-- 보관 기한은 저장하지 않고 member_accounts.withdrawn_at + WITHDRAWAL_KEEP_YEARS(전자상거래법 5년, src/features/member/domain/member-options.ts)로 계산하고,
-- 기한이 지나면 예약 작업(purge-withdrawn-members)이 이 행을 지운다(주문은 이름·연락처 없이 남는다).
CREATE TABLE member_withdrawals (
    member_id BIGINT      PRIMARY KEY REFERENCES member_accounts (id) ON DELETE CASCADE,
    name      VARCHAR(30) NOT NULL,
    phone     VARCHAR(11) NOT NULL
);
COMMENT ON TABLE  member_withdrawals       IS '탈퇴 회원 분리 보관(결제·분쟁 확인용). 최고관리자만 본다. 탈퇴 시각·보관 기한은 member_accounts.withdrawn_at 에서 계산';
COMMENT ON COLUMN member_withdrawals.name  IS '탈퇴 전 성함. member_profiles.name 에서 옮김(프로필은 탈퇴 때 지워짐)';
COMMENT ON COLUMN member_withdrawals.phone IS '탈퇴 전 휴대폰 번호. member_accounts.phone 에서 옮김(계정 행은 w+id 로 바뀌어 같은 번호로 재가입 가능)';
