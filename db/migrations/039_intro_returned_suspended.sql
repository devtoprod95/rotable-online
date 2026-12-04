-- 소개 반환 사유에 "상대 이용 정지"(suspended)를 더한다. 회원이 정지되면 탈퇴처럼 그 회원과 끝나지 않은 다른 회원의 소개를 반환해 소개 수를 돌려준다.
ALTER TABLE match_introductions DROP CONSTRAINT match_introductions_returned_check;
ALTER TABLE match_introductions ADD CONSTRAINT match_introductions_returned_check CHECK (
    (returned_at IS NULL AND returned_reason = '') OR (returned_at IS NOT NULL AND returned_reason IN ('no_reply', 'withdrawn', 'suspended'))
);
COMMENT ON COLUMN match_introductions.returned_reason IS '반환 사유. ''''=반환 안 됨, no_reply=상대가 2일 동안 답하지 않음, withdrawn=상대가 탈퇴함, suspended=상대가 이용 정지됨';
