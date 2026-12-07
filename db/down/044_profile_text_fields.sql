-- 044_profile_text_fields.sql 되돌리기. 수동 실행 전용. 매력포인트(charm) 내용은 지워진다.
SET search_path TO public_online;

ALTER TABLE member_profiles DROP COLUMN IF EXISTS charm;
ALTER TABLE member_profiles RENAME COLUMN personality TO intro;
COMMENT ON COLUMN member_profiles.intro      IS NULL;
COMMENT ON COLUMN member_profiles.ideal_type IS NULL;
DELETE FROM schema_migrations WHERE name = '044_profile_text_fields.sql';
