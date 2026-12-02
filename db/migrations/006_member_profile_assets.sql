-- 1) 선호 나이를 출생연도 범위로 저장한다. (화면은 나이로 고르고, 서버가 올해 기준으로 출생연도로 바꿔 저장)
--    나이는 해가 바뀌면 달라지지만 출생연도는 고정이라, 저장값이 시간이 지나도 같은 사람을 가리킨다.
-- 2) 학력·자산 규모·연봉(순서 있는 level), 자차·자가 여부와 각각의 선호 조건을 추가한다.
-- 컬럼 규칙: NOT NULL. 선호 조건은 DEFAULT(= 상관없음), 본인 정보는 직접 입력값이라 DEFAULT 를 두지 않는다
-- (기존 행 이전을 위해 임시 DEFAULT 로 추가한 뒤 바로 제거한다).

-- 1) 선호 나이 -> 선호 출생연도
ALTER TABLE member_profiles ADD COLUMN pref_birth_year_min SMALLINT NOT NULL DEFAULT 1900;
ALTER TABLE member_profiles ADD COLUMN pref_birth_year_max SMALLINT NOT NULL DEFAULT 2100;

UPDATE member_profiles
   SET pref_birth_year_min = CASE WHEN pref_age_max >= 99  THEN 1900 ELSE EXTRACT(YEAR FROM now())::int - pref_age_max END,
       pref_birth_year_max = CASE WHEN pref_age_min <= 19  THEN 2100 ELSE EXTRACT(YEAR FROM now())::int - pref_age_min END;

ALTER TABLE member_profiles DROP COLUMN pref_age_min;
ALTER TABLE member_profiles DROP COLUMN pref_age_max;

-- 2) 본인 정보
ALTER TABLE member_profiles ADD COLUMN education_level SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE member_profiles ADD COLUMN asset_level     SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE member_profiles ADD COLUMN income_level    SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE member_profiles ADD COLUMN has_car         BOOLEAN  NOT NULL DEFAULT false;
ALTER TABLE member_profiles ADD COLUMN owns_home       BOOLEAN  NOT NULL DEFAULT false;

ALTER TABLE member_profiles ALTER COLUMN education_level DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN asset_level     DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN income_level    DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN has_car         DROP DEFAULT;
ALTER TABLE member_profiles ALTER COLUMN owns_home       DROP DEFAULT;

-- 2) 선호 조건
ALTER TABLE member_profiles ADD COLUMN pref_education_min SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE member_profiles ADD COLUMN pref_education_max SMALLINT NOT NULL DEFAULT 4;
ALTER TABLE member_profiles ADD COLUMN pref_asset_min     SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE member_profiles ADD COLUMN pref_asset_max     SMALLINT NOT NULL DEFAULT 5;
ALTER TABLE member_profiles ADD COLUMN pref_income_min    SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE member_profiles ADD COLUMN pref_income_max    SMALLINT NOT NULL DEFAULT 5;
ALTER TABLE member_profiles ADD COLUMN pref_car_required  BOOLEAN  NOT NULL DEFAULT false;
ALTER TABLE member_profiles ADD COLUMN pref_home_required BOOLEAN  NOT NULL DEFAULT false;

ALTER TABLE member_profiles ADD CONSTRAINT member_profiles_level_check CHECK (
    education_level    BETWEEN 1 AND 4 AND asset_level    BETWEEN 1 AND 5 AND income_level    BETWEEN 1 AND 5
    AND pref_education_min BETWEEN 1 AND 4 AND pref_education_max BETWEEN 1 AND 4
    AND pref_asset_min     BETWEEN 1 AND 5 AND pref_asset_max     BETWEEN 1 AND 5
    AND pref_income_min    BETWEEN 1 AND 5 AND pref_income_max    BETWEEN 1 AND 5
);

COMMENT ON COLUMN member_profiles.pref_birth_year_min IS '선호 상대 출생연도 하한(나이 상한을 저장 시점의 올해 기준으로 변환). 기본 1900 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_birth_year_max IS '선호 상대 출생연도 상한(나이 하한을 변환). 기본 2100 = 제한 없음';
COMMENT ON COLUMN member_profiles.education_level     IS '학력 level. 1=고졸 2=전문대졸 3=대졸 4=대학원졸 (이름은 EDUCATION_OPTIONS)';
COMMENT ON COLUMN member_profiles.asset_level         IS '자산 규모 level 1~5 (구간은 ASSET_OPTIONS)';
COMMENT ON COLUMN member_profiles.income_level        IS '연봉 level 1~5 (구간은 INCOME_OPTIONS)';
COMMENT ON COLUMN member_profiles.has_car             IS '자차 보유';
COMMENT ON COLUMN member_profiles.owns_home           IS '자가 보유';
COMMENT ON COLUMN member_profiles.pref_education_min  IS '선호 학력 level 하한. 기본 1 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_education_max  IS '선호 학력 level 상한. 기본 4 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_asset_min      IS '선호 자산 level 하한. 기본 1 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_asset_max      IS '선호 자산 level 상한. 기본 5 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_income_min     IS '선호 연봉 level 하한. 기본 1 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_income_max     IS '선호 연봉 level 상한. 기본 5 = 제한 없음';
COMMENT ON COLUMN member_profiles.pref_car_required   IS 'true = 자차 있는 상대만. 기본 false = 상관없음';
COMMENT ON COLUMN member_profiles.pref_home_required  IS 'true = 자가 있는 상대만. 기본 false = 상관없음';
