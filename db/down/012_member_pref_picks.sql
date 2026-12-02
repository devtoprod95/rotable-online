-- 012_member_pref_picks.sql 되돌리기. 수동 실행 전용. 회원이 고른 중요 선호 조건이 사라진다.
SET search_path TO public_online;

DROP TABLE IF EXISTS member_pref_picks;
DELETE FROM schema_migrations WHERE name = '012_member_pref_picks.sql';
