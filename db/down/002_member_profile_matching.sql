-- 002_member_profile_matching.sql 되돌리기. 수동 실행 전용(마이그레이션 러너는 이 폴더를 읽지 않는다).
-- 취미·선호 음주/종교 값은 이전 구조에 담을 곳이 없어 사라진다.
SET search_path TO public_online;

ALTER TABLE member_profiles ADD COLUMN pref_birth_year_min SMALLINT;
ALTER TABLE member_profiles ADD COLUMN pref_birth_year_max SMALLINT;
ALTER TABLE member_profiles ADD COLUMN outer_preference     TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE member_profiles ADD COLUMN inner_preference     TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE member_profiles ADD COLUMN hobby                VARCHAR(200);

UPDATE member_profiles
   SET pref_birth_year_min = EXTRACT(YEAR FROM now())::int - pref_age_max,
       pref_birth_year_max = EXTRACT(YEAR FROM now())::int - pref_age_min;

ALTER TABLE member_profiles DROP COLUMN pref_age_min;
ALTER TABLE member_profiles DROP COLUMN pref_age_max;
ALTER TABLE member_profiles DROP COLUMN pref_drink_max;
ALTER TABLE member_profiles DROP COLUMN pref_religions;
ALTER TABLE member_profiles DROP COLUMN hobbies;

ALTER TABLE member_profiles ALTER COLUMN mbti DROP NOT NULL;
-- region 은 VARCHAR(10) 로 줄이면 입력 문자열이 잘리므로 되돌리지 않는다.
DELETE FROM schema_migrations WHERE name = '002_member_profile_matching.sql';
