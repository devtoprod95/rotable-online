-- 회원 탈퇴와 관리자 소개 수 조정.
--
-- 탈퇴: 계정 행은 남기고 status='withdrawn' 으로 바꾼다. 다른 회원 화면에 보이는 소개 기록(상대가 받은 소개, 상대를 선택한 기록, 상대의 매칭권 주문)이
-- 이 계정을 참조하기 때문이다. 나머지(프로필·사진·세션·동의·고른 조건·내 주문·상대에게 보이지 않는 내 소개)는 지운다.
-- 휴대폰 번호는 'w' + id 로 바꿔 같은 번호로 다시 가입할 수 있게 하고, 비밀번호 해시는 비운다. 화면에는 "탈퇴 회원"으로 보인다.
--
-- 소개 수 조정: 운영진이 회원의 받을 수 있는 소개 수를 직접 더하거나 뺀다(예: 탈퇴한 회원을 소개해 드린 만큼 돌려줌).
-- 받을 수 있는 소개 수 = 결제 완료된 이용권 주문의 profile_count 합 + 이 테이블의 amount 합. 남은 수는 여기서 소개받은 건수를 뺀다(저장하지 않는다).

ALTER TABLE member_accounts DROP CONSTRAINT member_accounts_status_check;
ALTER TABLE member_accounts ADD  CONSTRAINT member_accounts_status_check CHECK (status IN ('pending', 'active', 'rejected', 'suspended', 'withdrawn'));
ALTER TABLE member_accounts ADD COLUMN withdrawn_at TIMESTAMPTZ;

COMMENT ON COLUMN member_accounts.status       IS 'pending=심사대기, active=소개 대상, rejected=가입 거절(사유는 reject_reason), suspended=정지, withdrawn=탈퇴(개인정보는 지우고 다른 회원에게 보이는 소개 기록만 남김)';
COMMENT ON COLUMN member_accounts.phone        IS '숫자만 저장한 휴대폰 번호(로그인 ID). 탈퇴하면 w+id 로 바꿔 같은 번호로 다시 가입할 수 있게 한다';
COMMENT ON COLUMN member_accounts.withdrawn_at IS '탈퇴한 시각. NULL=탈퇴하지 않음';

CREATE TABLE match_quota_adjustments (
    id         BIGSERIAL    PRIMARY KEY,
    member_id  BIGINT       NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    amount     SMALLINT     NOT NULL,
    reason     VARCHAR(200) NOT NULL,
    admin_id   BIGINT       REFERENCES admin_accounts (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT match_quota_adjustments_amount_check CHECK (amount <> 0)
);
CREATE INDEX match_quota_adjustments_member_idx ON match_quota_adjustments (member_id);
COMMENT ON TABLE  match_quota_adjustments          IS '운영진이 직접 조정한 받을 수 있는 소개 수. 합계가 이용권 소개 수에 더해진다';
COMMENT ON COLUMN match_quota_adjustments.amount   IS '조정한 수. 양수=늘림, 음수=줄임';
COMMENT ON COLUMN match_quota_adjustments.reason   IS '조정한 이유(예: 탈퇴 회원 소개분 돌려드림)';
COMMENT ON COLUMN match_quota_adjustments.admin_id IS '조정한 관리자. NULL=그 관리자 계정이 지워짐';
