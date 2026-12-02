-- 가입 정보를 매칭 로직이 판정할 수 있는 항목 중심으로 바꾼다.
-- 1) 외적/내적 우선순위(outer/inner_preference) 제거. 순서만 받아서는 매칭 규칙으로 쓸 수 없다.
-- 2) 선호 출생연도 -> 선호 나이. 선호 음주 상한, 선호 종교 추가. (선호 키·지역·흡연은 기존 컬럼 그대로)
-- 3) 거주지는 자유 입력(예: 서울시 강남구). 시·도는 코드(regionOf)가 이 문자열에서 계산한다.
-- 4) 취미는 선택지에서 고른 목록(hobbies). MBTI 필수.
-- 기존 행의 mbti 가 NULL 이면 SET NOT NULL 이 실패하고 전체가 롤백된다.

ALTER TABLE member_profiles ADD COLUMN pref_age_min   SMALLINT;
ALTER TABLE member_profiles ADD COLUMN pref_age_max   SMALLINT;
ALTER TABLE member_profiles ADD COLUMN pref_drink_max VARCHAR(20);
ALTER TABLE member_profiles ADD COLUMN pref_religions TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE member_profiles ADD COLUMN hobbies        TEXT[] NOT NULL DEFAULT '{}';

-- 출생연도 범위를 나이 범위로 옮긴다. (나이 = 올해 - 출생연도)
UPDATE member_profiles
   SET pref_age_min = EXTRACT(YEAR FROM now())::int - pref_birth_year_max,
       pref_age_max = EXTRACT(YEAR FROM now())::int - pref_birth_year_min;

ALTER TABLE member_profiles DROP COLUMN pref_birth_year_min;
ALTER TABLE member_profiles DROP COLUMN pref_birth_year_max;
ALTER TABLE member_profiles DROP COLUMN outer_preference;
ALTER TABLE member_profiles DROP COLUMN inner_preference;
ALTER TABLE member_profiles DROP COLUMN hobby;

ALTER TABLE member_profiles ALTER COLUMN region TYPE VARCHAR(50);
ALTER TABLE member_profiles ALTER COLUMN mbti SET NOT NULL;

COMMENT ON COLUMN member_profiles.region         IS '거주지 자유 입력(예: 서울시 강남구). 시·도는 regionOf() 로 계산하며 따로 저장하지 않는다';
COMMENT ON COLUMN member_profiles.pref_age_min   IS '선호 상대 최소 만 나이. NULL=제한 없음';
COMMENT ON COLUMN member_profiles.pref_age_max   IS '선호 상대 최대 만 나이. NULL=제한 없음';
COMMENT ON COLUMN member_profiles.pref_drink_max IS '상대의 음주 빈도 상한(drink_frequency 선택지 중 하나). NULL=상관없음';
COMMENT ON COLUMN member_profiles.pref_religions IS '선호 상대 종교. 빈 배열=상관없음';
COMMENT ON COLUMN member_profiles.hobbies        IS '취미(선택지에서 1~5개)';
