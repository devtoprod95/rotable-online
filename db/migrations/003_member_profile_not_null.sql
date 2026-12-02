-- 컬럼 규칙(.kiro/steering/column-rules.md): 기본은 NOT NULL + DEFAULT.
-- "제한 없음"을 NULL 로 두지 않고 범위 전체를 뜻하는 기본값으로 저장한다. 매칭 쿼리가 NULL 분기 없이 BETWEEN 으로 판정할 수 있다.
--   나이 19~99, 키 100~250, 음주 상한 '거의 매일'(=모든 빈도 허용)
-- 기존 NULL 값은 기본값으로 채운 뒤 NOT NULL 을 건다.

UPDATE member_profiles SET pref_age_min    = 19          WHERE pref_age_min    IS NULL;
UPDATE member_profiles SET pref_age_max    = 99          WHERE pref_age_max    IS NULL;
UPDATE member_profiles SET pref_height_min = 100         WHERE pref_height_min IS NULL;
UPDATE member_profiles SET pref_height_max = 250         WHERE pref_height_max IS NULL;
UPDATE member_profiles SET pref_drink_max  = '거의 매일' WHERE pref_drink_max  IS NULL;

ALTER TABLE member_profiles ALTER COLUMN pref_age_min    SET DEFAULT 19;
ALTER TABLE member_profiles ALTER COLUMN pref_age_max    SET DEFAULT 99;
ALTER TABLE member_profiles ALTER COLUMN pref_height_min SET DEFAULT 100;
ALTER TABLE member_profiles ALTER COLUMN pref_height_max SET DEFAULT 250;
ALTER TABLE member_profiles ALTER COLUMN pref_drink_max  SET DEFAULT '거의 매일';

ALTER TABLE member_profiles ALTER COLUMN pref_age_min    SET NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_age_max    SET NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_height_min SET NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_height_max SET NOT NULL;
ALTER TABLE member_profiles ALTER COLUMN pref_drink_max  SET NOT NULL;

COMMENT ON COLUMN member_profiles.pref_age_min    IS '선호 상대 최소 만 나이. 기본 19 = 하한 없음';
COMMENT ON COLUMN member_profiles.pref_age_max    IS '선호 상대 최대 만 나이. 기본 99 = 상한 없음';
COMMENT ON COLUMN member_profiles.pref_height_min IS '선호 상대 최소 키(cm). 기본 100 = 하한 없음';
COMMENT ON COLUMN member_profiles.pref_height_max IS '선호 상대 최대 키(cm). 기본 250 = 상한 없음';
COMMENT ON COLUMN member_profiles.pref_drink_max  IS '상대의 음주 빈도 상한(drink_frequency 선택지 중 하나). 기본 거의 매일 = 상관없음';

-- NULL 을 허용하는 컬럼은 이유를 comment 로 남긴다. (column-rules.md)
COMMENT ON COLUMN member_accounts.locked_until  IS 'NULL = 잠기지 않음. 이 시각 전까지 로그인 차단(5회 연속 실패 시 10분)';
COMMENT ON COLUMN member_accounts.last_login_at IS 'NULL = 아직 로그인한 적 없음';
