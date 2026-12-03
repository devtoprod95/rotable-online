-- 020_match_score.sql 되돌리기. 수동 실행 전용. 점수 기록과 합계가 모두 사라진다.
SET search_path TO public_online;

DROP TRIGGER IF EXISTS match_score_entries_after_insert ON match_score_entries;
DROP FUNCTION IF EXISTS match_score_entries_add_total();
DROP TABLE IF EXISTS match_score_entries;
DROP INDEX IF EXISTS member_accounts_match_score_idx;
ALTER TABLE member_accounts DROP COLUMN IF EXISTS match_score;
DELETE FROM schema_migrations WHERE name = '020_match_score.sql';
