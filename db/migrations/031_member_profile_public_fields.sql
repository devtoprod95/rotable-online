-- 프로필 공개 설정: 학력·연봉·자산 규모·자차·자가를 소개 상대에게 공개할지 회원이 항목마다 고른다. 기본은 모두 비공개.
-- 공개 여부와 관계없이 운영진은 이 정보를 선호 조건 매칭에 쓴다. 항목 key 의 원본은 src/domain/profile-visibility.ts 의 VISIBILITY_FIELDS.

ALTER TABLE member_profiles ADD COLUMN public_fields TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE member_profiles ADD CONSTRAINT member_profiles_public_fields_check
  CHECK (public_fields <@ ARRAY['education', 'income', 'asset', 'car', 'home']::TEXT[]);

COMMENT ON COLUMN member_profiles.public_fields IS '소개 상대에게 공개한 항목(education=학력, income=연봉, asset=자산 규모, car=자차, home=자가). 빈 배열 = 모두 비공개. 운영진은 공개 여부와 관계없이 매칭에 사용';
