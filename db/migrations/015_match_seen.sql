-- 홈의 "N" 표시: 회원이 아직 확인하지 않은 소개·선택을 구분한다.
-- 소개 행 하나가 두 사람에게 각각 의미가 있다. member_id(소개받은 사람)에게는 "새로 도착한 소개"이고, target_id(소개된 사람)에게는 response 가 ok 일 때 "나를 선택한 분"이다.
-- 그래서 확인 시각을 두 컬럼으로 나눈다. 둘 다 사용자가 매칭 탭을 연 시각이고, 새로 만들어지는 행은 NULL 이다.

ALTER TABLE match_introductions ADD COLUMN seen_at        TIMESTAMPTZ;
ALTER TABLE match_introductions ADD COLUMN chosen_seen_at TIMESTAMPTZ;

COMMENT ON COLUMN match_introductions.seen_at        IS '소개받은 사람(member_id)이 매칭 탭에서 이 소개를 확인한 시각. NULL=아직 확인하지 않음(홈에 N 표시)';
COMMENT ON COLUMN match_introductions.chosen_seen_at IS '소개된 사람(target_id)이 "나를 선택한 분"으로 이 행을 확인한 시각. NULL=아직 확인하지 않음(홈에 N 표시). response 가 ok 일 때만 의미가 있다';
