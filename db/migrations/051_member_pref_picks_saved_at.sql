-- 회원이 결제 후 중요 조건(member_pref_picks)을 직접 저장했는지. 0개 저장도 "저장함"이다(행이 없어 member_pref_picks 로는 알 수 없다).
-- 저장 전이면 "소개 필요"가 아니고 소개할 수 없다(판정: src/features/member/server/member-prefs.ts 의 pickStateOf).
ALTER TABLE member_accounts ADD COLUMN pref_picks_saved_at TIMESTAMPTZ;
COMMENT ON COLUMN member_accounts.pref_picks_saved_at IS '중요 조건을 마지막으로 저장한 시각. NULL = 아직 저장하지 않음(소개 전 회원이 선호 조건 화면에서 저장해야 한다, 0개 저장도 저장)';

-- 이미 중요 조건을 고른 회원은 저장한 것으로 본다(가장 이른 선택 시각).
UPDATE member_accounts a
   SET pref_picks_saved_at = p.first_at
  FROM (SELECT member_id, MIN(created_at) AS first_at FROM member_pref_picks GROUP BY member_id) p
 WHERE p.member_id = a.id;

-- 되돌리기: ALTER TABLE member_accounts DROP COLUMN pref_picks_saved_at;
