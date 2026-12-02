-- 011_member_reapply.sql 되돌리기. 수동 실행 전용. 재승인 요청 내용·시각이 사라진다.
SET search_path TO public_online;

ALTER TABLE member_accounts DROP COLUMN reapply_message, DROP COLUMN reapplied_at;

DELETE FROM schema_migrations WHERE name = '011_member_reapply.sql';
