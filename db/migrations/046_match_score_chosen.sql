-- 매칭 희망을 받으면 점수 +1. 누가 매칭 희망했는지는 그 소개 행(match_introductions: member_id = 매칭 희망한 회원, target_id = 받은 회원)을 가리켜 남긴다.
-- 이름·회원 번호를 따로 복사하지 않고 introduction_id 로 읽는다. 한 소개 행에는 점수가 한 번만 생긴다(유니크).
-- 합계(member_accounts.match_score)는 기존 트리거가 기록을 추가할 때 같이 더한다.
ALTER TABLE match_score_entries ADD COLUMN introduction_id BIGINT REFERENCES match_introductions (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX match_score_entries_introduction_unique ON match_score_entries (introduction_id);
COMMENT ON COLUMN match_score_entries.introduction_id IS '점수가 생긴 소개 행(item=chosen). 매칭 희망한 회원 = 그 행의 member_id. NULL = 운영진 조정이거나 소개 행이 지워짐';
COMMENT ON COLUMN match_score_entries.item            IS '점수 항목: admin=운영진이 직접 줌, chosen=매칭 희망을 받음(+1). 이름은 src/features/introduction/domain/match-score.ts';

-- 지금까지 받은 매칭 희망도 같은 규칙으로 점수에 넣는다(트리거가 합계에 더한다).
INSERT INTO match_score_entries (member_id, item, points, reason, introduction_id, created_at)
SELECT target_id, 'chosen', 1, '', id, COALESCE(responded_at, created_at)
  FROM match_introductions
 WHERE response = 'ok';
