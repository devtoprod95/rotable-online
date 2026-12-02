-- 거주지를 시·도(region, 선택·매칭용)와 구·동(region_detail, 입력·표시용)으로 나눈다.
-- 002 에서 region 이 자유 입력 문자열(예: "서울시 강남구")이 되었으므로, 첫 단어에서 시·도를 뽑아 region 을 정리하고 나머지를 region_detail 로 옮긴다.
-- region_detail 은 사용자가 직접 입력하는 값이라 DEFAULT 를 두지 않는다. (기존 행 이전을 위해 임시로 '' 를 쓰고 바로 제거)

ALTER TABLE member_profiles ADD COLUMN region_detail VARCHAR(50) NOT NULL DEFAULT '';

UPDATE member_profiles
   SET region_detail = btrim(regexp_replace(region, '^\S+\s*', '')),
       region        = CASE
           WHEN region LIKE '서울%'                          THEN '서울'
           WHEN region LIKE '경기%'                          THEN '경기'
           WHEN region LIKE '인천%'                          THEN '인천'
           WHEN region LIKE '부산%'                          THEN '부산'
           WHEN region LIKE '대구%'                          THEN '대구'
           WHEN region LIKE '대전%'                          THEN '대전'
           WHEN region LIKE '광주%'                          THEN '광주'
           WHEN region LIKE '울산%'                          THEN '울산'
           WHEN region LIKE '세종%'                          THEN '세종'
           WHEN region LIKE '강원%'                          THEN '강원'
           WHEN region LIKE '충북%' OR region LIKE '충청북%' THEN '충북'
           WHEN region LIKE '충남%' OR region LIKE '충청남%' THEN '충남'
           WHEN region LIKE '전북%' OR region LIKE '전라북%' THEN '전북'
           WHEN region LIKE '전남%' OR region LIKE '전라남%' THEN '전남'
           WHEN region LIKE '경북%' OR region LIKE '경상북%' THEN '경북'
           WHEN region LIKE '경남%' OR region LIKE '경상남%' THEN '경남'
           WHEN region LIKE '제주%'                          THEN '제주'
           ELSE left(region, 10)
       END;

ALTER TABLE member_profiles ALTER COLUMN region        TYPE VARCHAR(10);
ALTER TABLE member_profiles ALTER COLUMN region_detail DROP DEFAULT;

COMMENT ON COLUMN member_profiles.region        IS '거주 시·도(서울, 경기 …). 선호 지역(pref_regions)과 같은 값 집합이며 매칭에 쓴다';
COMMENT ON COLUMN member_profiles.region_detail IS '거주 구·동 자유 입력(예: 강남구). 표시용이며 매칭에 쓰지 않는다';
