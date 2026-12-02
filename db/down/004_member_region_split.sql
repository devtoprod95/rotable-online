-- 004_member_region_split.sql 되돌리기. 수동 실행 전용(마이그레이션 러너는 이 폴더를 읽지 않는다).
SET search_path TO public_online;

ALTER TABLE member_profiles ALTER COLUMN region TYPE VARCHAR(50);
UPDATE member_profiles SET region = btrim(region || ' ' || region_detail);
ALTER TABLE member_profiles DROP COLUMN region_detail;

COMMENT ON COLUMN member_profiles.region IS '거주지 자유 입력(예: 서울시 강남구)';
DELETE FROM schema_migrations WHERE name = '004_member_region_split.sql';
