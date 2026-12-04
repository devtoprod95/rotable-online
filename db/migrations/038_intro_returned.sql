-- 소개 반환. 소개 수를 자동으로 돌려줄 때 소개 행을 지우지 않고 반환 표시를 한다(언제·왜 돌려줬는지가 남아 주문 내역에 보인다).
-- 반환된 행은 소개 수 차감에서 빠지고(소개 수 1 반환), 회원 화면의 소개 목록에서 숨긴다. 반환의 원본은 이 행 하나다.
ALTER TABLE match_introductions ADD COLUMN returned_at TIMESTAMPTZ;
ALTER TABLE match_introductions ADD COLUMN returned_reason VARCHAR(10) NOT NULL DEFAULT '';
ALTER TABLE match_introductions ADD CONSTRAINT match_introductions_returned_check CHECK (
    (returned_at IS NULL AND returned_reason = '') OR (returned_at IS NOT NULL AND returned_reason IN ('no_reply', 'withdrawn'))
);
CREATE INDEX match_introductions_returned_idx ON match_introductions (member_id, returned_at DESC) WHERE returned_at IS NOT NULL;
COMMENT ON COLUMN match_introductions.returned_at     IS '소개 수를 돌려준 시각. NULL=반환 안 됨. 반환된 행은 소개 수 차감에서 빠지고 회원 화면 목록에서 숨긴다';
COMMENT ON COLUMN match_introductions.returned_reason IS '반환 사유. ''''=반환 안 됨, no_reply=상대가 2일 동안 답하지 않음, withdrawn=상대가 탈퇴함';
