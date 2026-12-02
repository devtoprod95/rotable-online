-- 015_match_seen.sql 되돌리기. 수동 실행 전용. 소개·선택을 확인한 기록이 사라진다(홈 N 표시가 다시 모두 새 것으로 보인다).
SET search_path TO public_online;

ALTER TABLE match_introductions DROP COLUMN IF EXISTS chosen_seen_at;
ALTER TABLE match_introductions DROP COLUMN IF EXISTS seen_at;
DELETE FROM schema_migrations WHERE name = '015_match_seen.sql';
