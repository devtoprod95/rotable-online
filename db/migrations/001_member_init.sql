-- 스키마: public_online (migrate 러너가 search_path 를 고정한다. rotable 의 public 과 분리).
-- 회원 도메인(prefix: member_). 로그인 계정, 프로필, 사진, 세션.
-- 같은 사실은 한 곳에만 저장한다: 계정 정보는 member_accounts, 소개용 정보는 member_profiles.

CREATE TABLE member_accounts (
    id                 BIGSERIAL    PRIMARY KEY,
    phone              VARCHAR(11)  NOT NULL UNIQUE,
    password_hash      TEXT         NOT NULL,
    status             VARCHAR(10)  NOT NULL DEFAULT 'pending',
    failed_login_count SMALLINT     NOT NULL DEFAULT 0,
    locked_until       TIMESTAMPTZ,
    last_login_at      TIMESTAMPTZ,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT member_accounts_status_check CHECK (status IN ('pending', 'active', 'suspended'))
);
COMMENT ON COLUMN member_accounts.phone  IS '숫자만 저장한 휴대폰 번호(로그인 ID)';
COMMENT ON COLUMN member_accounts.status IS 'pending=심사대기, active=소개 대상, suspended=정지';
COMMENT ON COLUMN member_accounts.failed_login_count IS '연속 로그인 실패 횟수. 성공하면 0으로 초기화';
COMMENT ON COLUMN member_accounts.locked_until       IS '이 시각 전까지 로그인 차단(5회 연속 실패 시 10분)';

CREATE TABLE member_profiles (
    member_id          BIGINT       PRIMARY KEY REFERENCES member_accounts (id) ON DELETE CASCADE,
    name               VARCHAR(30)  NOT NULL,
    gender             CHAR(1)      NOT NULL,
    birth_year         SMALLINT     NOT NULL,
    height             SMALLINT     NOT NULL,
    job                VARCHAR(50)  NOT NULL,
    region             VARCHAR(10)  NOT NULL,
    mbti               CHAR(4),
    is_smoker          BOOLEAN      NOT NULL,
    drink_frequency    VARCHAR(20)  NOT NULL,
    religion           VARCHAR(10)  NOT NULL,
    hobby              VARCHAR(200),
    intro              TEXT         NOT NULL,
    ideal_type         TEXT         NOT NULL,
    pref_birth_year_min SMALLINT,
    pref_birth_year_max SMALLINT,
    pref_height_min    SMALLINT,
    pref_height_max    SMALLINT,
    pref_regions       TEXT[]       NOT NULL DEFAULT '{}',
    pref_smoker        VARCHAR(10)  NOT NULL DEFAULT 'any',
    outer_preference   TEXT[]       NOT NULL DEFAULT '{}',
    inner_preference   TEXT[]       NOT NULL DEFAULT '{}',
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT member_profiles_gender_check      CHECK (gender IN ('M', 'F')),
    CONSTRAINT member_profiles_pref_smoker_check CHECK (pref_smoker IN ('any', 'non_smoker'))
);
COMMENT ON COLUMN member_profiles.gender IS 'M=남, F=여';
COMMENT ON COLUMN member_profiles.pref_regions     IS '선호 지역. 빈 배열=상관없음';
COMMENT ON COLUMN member_profiles.pref_smoker      IS 'any=상관없음, non_smoker=비흡연자만';
COMMENT ON COLUMN member_profiles.outer_preference IS '외적 우선순위. 배열 순서 = 우선순위(앞이 높음). 빈 배열=상관없음';
COMMENT ON COLUMN member_profiles.inner_preference IS '내적 우선순위. 배열 순서 = 우선순위(앞이 높음). 빈 배열=상관없음';

CREATE TABLE member_photos (
    id         BIGSERIAL   PRIMARY KEY,
    member_id  BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    kind       VARCHAR(5)  NOT NULL,
    sort_order SMALLINT    NOT NULL,
    file_key   TEXT        NOT NULL UNIQUE,
    mime       VARCHAR(20) NOT NULL,
    size_bytes INTEGER     NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT member_photos_kind_check  CHECK (kind IN ('face', 'style')),
    CONSTRAINT member_photos_order_unique UNIQUE (member_id, kind, sort_order)
);
COMMENT ON COLUMN member_photos.kind     IS 'face=얼굴 사진(2장), style=스타일 사진(2~4장)';
COMMENT ON COLUMN member_photos.file_key IS 'UPLOAD_DIR 아래 파일명. 파일의 유일한 위치 정보';

CREATE TABLE member_sessions (
    id         BIGSERIAL   PRIMARY KEY,
    member_id  BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    token_hash CHAR(64)    NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON COLUMN member_sessions.token_hash IS '쿠키 토큰의 SHA-256. 원본 토큰은 저장하지 않는다';
CREATE INDEX member_sessions_member_id_idx ON member_sessions (member_id);
