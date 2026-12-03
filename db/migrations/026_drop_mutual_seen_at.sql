-- 025 에서 추가한 mutual_seen_at 은 중복 저장이라 되돌린다.
-- 상대가 나중에 OK 해서 서로 OK 가 되면 그 상대의 행(member_id = 상대, target_id = 나)이 새로 생긴 "나를 선택한 분"이 되고,
-- 그 행의 chosen_seen_at 이 이미 "확인했는가"를 담고 있다. 서로 OK 알림도 그 값 하나로 판정한다.
ALTER TABLE match_introductions DROP COLUMN mutual_seen_at;
