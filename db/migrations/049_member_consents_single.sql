-- 가입 동의 항목에 'single'(미혼 확인)을 추가한다. 항목 목록의 원본은 코드(src/features/auth/domain/consents.ts)이고 여기는 허용값 검사만 한다.
ALTER TABLE member_consents DROP CONSTRAINT member_consents_kind_check;
ALTER TABLE member_consents ADD CONSTRAINT member_consents_kind_check
    CHECK (kind IN ('age_over_19', 'single', 'terms', 'privacy_collect', 'sensitive_info', 'profile_to_match'));
