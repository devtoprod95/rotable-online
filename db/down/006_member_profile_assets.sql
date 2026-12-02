-- 006_member_profile_assets.sql 되돌리기. 수동 실행 전용. 학력·자산·연봉·자차·자가 값은 사라진다.
SET search_path TO public_online;

ALTER TABLE member_profiles DROP CONSTRAINT IF EXISTS member_profiles_level_check;
ALTER TABLE member_profiles
    DROP COLUMN pref_education_min, DROP COLUMN pref_education_max,
    DROP COLUMN pref_asset_min,     DROP COLUMN pref_asset_max,
    DROP COLUMN pref_income_min,    DROP COLUMN pref_income_max,
    DROP COLUMN pref_car_required,  DROP COLUMN pref_home_required,
    DROP COLUMN education_level,    DROP COLUMN asset_level, DROP COLUMN income_level,
    DROP COLUMN has_car,            DROP COLUMN owns_home;

ALTER TABLE member_profiles ADD COLUMN pref_age_min SMALLINT NOT NULL DEFAULT 19;
ALTER TABLE member_profiles ADD COLUMN pref_age_max SMALLINT NOT NULL DEFAULT 99;
UPDATE member_profiles
   SET pref_age_min = CASE WHEN pref_birth_year_max >= 2100 THEN 19 ELSE EXTRACT(YEAR FROM now())::int - pref_birth_year_max END,
       pref_age_max = CASE WHEN pref_birth_year_min <= 1900 THEN 99 ELSE EXTRACT(YEAR FROM now())::int - pref_birth_year_min END;
ALTER TABLE member_profiles DROP COLUMN pref_birth_year_min, DROP COLUMN pref_birth_year_max;

DELETE FROM schema_migrations WHERE name = '006_member_profile_assets.sql';
