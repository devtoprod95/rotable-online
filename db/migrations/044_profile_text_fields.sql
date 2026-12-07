-- 가입 "나를 소개해 주세요"를 세 문항으로 나눈다: 저의 성격 및 연애관은(personality) · 저의 매력포인트는(charm) · 제가 만나고 싶은 분은(ideal_type).
-- 예전 자기소개(intro)는 성격 및 연애관으로 옮긴다(컬럼 이름만 바꿔 내용을 그대로 둔다). 매력포인트는 새 문항이라 기존 회원은 빈 값이고, 화면은 빈 문항을 숨긴다.
-- 문항 이름의 원본은 PROFILE_TEXT_FIELDS(src/features/member/domain/member-options.ts).
ALTER TABLE member_profiles RENAME COLUMN intro TO personality;

-- 회원이 직접 입력하는 값이라 기본값을 두지 않는다(column-rules.md). 기존 행만 빈 값으로 채운 뒤 기본값을 지운다.
ALTER TABLE member_profiles ADD COLUMN charm TEXT NOT NULL DEFAULT '';
ALTER TABLE member_profiles ALTER COLUMN charm DROP DEFAULT;

COMMENT ON COLUMN member_profiles.personality IS '저의 성격 및 연애관은(가입 필수, 10자 이상). 예전 자기소개(intro)를 이어받음';
COMMENT ON COLUMN member_profiles.charm       IS '저의 매력포인트는(가입 필수, 10자 이상). 이 마이그레이션 전에 가입한 회원은 빈 값(화면에서 숨김)';
COMMENT ON COLUMN member_profiles.ideal_type  IS '제가 만나고 싶은 분은(가입 필수, 10자 이상)';
