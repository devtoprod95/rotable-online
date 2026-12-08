-- 049_member_consents_single.sql 되돌리기. 수동 실행 전용. 'single' 동의 기록이 먼저 지워진다.
SET search_path TO public_online;

DELETE FROM member_consents WHERE kind = 'single';
ALTER TABLE member_consents DROP CONSTRAINT member_consents_kind_check;
ALTER TABLE member_consents ADD CONSTRAINT member_consents_kind_check
    CHECK (kind IN ('age_over_19', 'terms', 'privacy_collect', 'sensitive_info', 'profile_to_match'));
DELETE FROM schema_migrations WHERE name = '049_member_consents_single.sql';
