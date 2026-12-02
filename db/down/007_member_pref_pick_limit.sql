-- 007_member_pref_pick_limit.sql 되돌리기. 수동 실행 전용. 정해 둔 선호 조건 최대 수·승인 시각은 사라진다.
SET search_path TO public_online;

ALTER TABLE member_accounts DROP COLUMN pref_pick_limit, DROP COLUMN approved_at;

DELETE FROM schema_migrations WHERE name = '007_member_pref_pick_limit.sql';
