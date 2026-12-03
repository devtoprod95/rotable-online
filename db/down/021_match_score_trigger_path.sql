-- 021_match_score_trigger_path.sql 되돌리기. 수동 실행 전용. 함수를 search_path 고정 없는 020 상태로 되돌린다(앱에서 점수 기록이 다시 실패한다).
SET search_path TO public_online;

CREATE OR REPLACE FUNCTION match_score_entries_add_total() RETURNS trigger
    RESET search_path
AS $$
BEGIN
    UPDATE member_accounts SET match_score = match_score + NEW.points WHERE id = NEW.member_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DELETE FROM schema_migrations WHERE name = '021_match_score_trigger_path.sql';
