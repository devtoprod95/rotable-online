-- 003_member_profile_not_null.sql 되돌리기. 수동 실행 전용(마이그레이션 러너는 이 폴더를 읽지 않는다).
SET search_path TO public_online;

ALTER TABLE member_profiles ALTER COLUMN pref_age_min    DROP NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_age_max    DROP NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_height_min DROP NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_height_max DROP NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_drink_max  DROP NOT NULL;

ALTER TABLE member_profiles ALTER COLUMN pref_age_min    DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN pref_age_max    DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN pref_height_min DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN pref_height_max DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN pref_drink_max  DROP DEFAULT;
-- 기본값으로 채워진 값(19/99/100/250/거의 매일)은 NULL 로 되돌리지 않는다.
DELETE FROM schema_migrations WHERE name = '003_member_profile_not_null.sql';
