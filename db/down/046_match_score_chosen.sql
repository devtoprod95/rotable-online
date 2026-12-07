-- 046_match_score_chosen.sql 되돌리기. 수동 실행 전용. 매칭 희망으로 생긴 점수를 합계에서 빼고 기록을 지운다.
SET search_path TO public_online;

UPDATE member_accounts a
   SET match_score = a.match_score - s.points
  FROM (SELECT member_id, SUM(points) AS points FROM match_score_entries WHERE item = 'chosen' GROUP BY member_id) s
 WHERE a.id = s.member_id;
DELETE FROM match_score_entries WHERE item = 'chosen';
DROP INDEX IF EXISTS match_score_entries_introduction_unique;
ALTER TABLE match_score_entries DROP COLUMN IF EXISTS introduction_id;
COMMENT ON COLUMN match_score_entries.item IS '점수 항목: admin=운영진이 직접 줌(항목 이름은 src/domain/match-score.ts)';
DELETE FROM schema_migrations WHERE name = '046_match_score_chosen.sql';
