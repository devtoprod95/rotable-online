-- 회원가입 동의 기록. 누가 어떤 항목의 어떤 버전 안내문에 언제 동의했는지 남긴다(동의 입증 자료).
-- 항목·안내문 원본은 코드(src/domain/consents.ts)이고, 여기에는 동의 사실만 저장한다.

CREATE TABLE member_consents (
    id         BIGSERIAL   PRIMARY KEY,
    member_id  BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    kind       VARCHAR(30) NOT NULL,
    version    VARCHAR(20) NOT NULL,
    agreed_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT member_consents_kind_check CHECK (kind IN ('age_over_19', 'terms', 'privacy_collect', 'sensitive_info', 'profile_to_match')),
    CONSTRAINT member_consents_unique     UNIQUE (member_id, kind, version)
);
COMMENT ON TABLE  member_consents         IS '회원가입 동의 기록';
COMMENT ON COLUMN member_consents.kind    IS 'age_over_19=만19세 이상, terms=이용약관, privacy_collect=개인정보 수집·이용, sensitive_info=민감정보(종교), profile_to_match=소개 상대에게 프로필 제공';
COMMENT ON COLUMN member_consents.version IS '동의한 안내문 버전(CONSENT_VERSION, 날짜)';
