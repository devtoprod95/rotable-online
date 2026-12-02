-- 승인 거절된 회원이 보완한 내용을 적어 다시 승인을 요청한다(재승인 요청).
-- 재요청하면 status 는 다시 pending 이 되고(원본은 status), 이 컬럼들은 회원이 남긴 말과 시각만 저장한다.
-- 거절 사유(reject_reason)는 운영진이 재요청을 볼 때 참고하도록 그대로 둔다. 승인하거나 다시 거절하면 이 두 컬럼은 비운다.

ALTER TABLE member_accounts ADD COLUMN reapply_message TEXT NOT NULL DEFAULT '';
ALTER TABLE member_accounts ADD COLUMN reapplied_at     TIMESTAMPTZ;

COMMENT ON COLUMN member_accounts.reapply_message IS '재승인 요청 때 회원이 운영진에게 남긴 말(보완한 내용). 빈 문자열=재요청한 적 없음';
COMMENT ON COLUMN member_accounts.reapplied_at    IS '재승인을 요청한 시각. NULL=재요청 대기 중이 아님';
