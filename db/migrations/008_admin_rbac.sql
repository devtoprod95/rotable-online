-- 관리자 도메인(prefix: admin_). 회원(member_) 테이블과 완전히 별개다.
-- 계정(admin_accounts) · 역할(admin_roles) · 계정-역할(admin_account_roles) · 역할-허용 항목(admin_role_pages) · 세션(admin_sessions).
-- 권한 항목(page_key)의 목록과 이름의 원본은 코드(src/domain/admin-pages.ts)다. DB 에는 "어느 역할에 어느 항목을 허용했는가"만 저장한다(허용 목록 방식).
-- 환경변수(ADMIN_ID/ADMIN_PASSWORD) 계정은 DB 에 없는 내장 최고관리자다. 그 세션은 admin_sessions.admin_id 가 NULL 이다.

CREATE TABLE admin_accounts (
    id                 BIGSERIAL    PRIMARY KEY,
    username           VARCHAR(30)  NOT NULL UNIQUE,
    name               VARCHAR(30)  NOT NULL,
    password_hash      TEXT         NOT NULL,
    is_active          BOOLEAN      NOT NULL DEFAULT true,
    failed_login_count SMALLINT     NOT NULL DEFAULT 0,
    locked_until       TIMESTAMPTZ,
    last_login_at      TIMESTAMPTZ,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
COMMENT ON TABLE  admin_accounts                    IS '관리자 계정';
COMMENT ON COLUMN admin_accounts.is_active          IS 'false=정지(로그인·세션 차단)';
COMMENT ON COLUMN admin_accounts.failed_login_count IS '연속 로그인 실패 횟수. 성공하면 0으로 초기화';
COMMENT ON COLUMN admin_accounts.locked_until       IS '이 시각 전까지 로그인 차단(5회 연속 실패 시 10분). NULL=잠기지 않음';
COMMENT ON COLUMN admin_accounts.last_login_at      IS '마지막 로그인 시각. NULL=아직 로그인한 적 없음';

CREATE TABLE admin_roles (
    id           BIGSERIAL   PRIMARY KEY,
    name         VARCHAR(30) NOT NULL UNIQUE,
    display_name VARCHAR(30) NOT NULL,
    is_system    BOOLEAN     NOT NULL DEFAULT false,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT admin_roles_name_check CHECK (name ~ '^[A-Za-z][A-Za-z0-9_]*$')
);
COMMENT ON TABLE  admin_roles           IS '관리자 역할';
COMMENT ON COLUMN admin_roles.name      IS '코드로 쓰는 역할명(영문). superAdmin 은 모든 항목을 허용하는 최고관리자 역할';
COMMENT ON COLUMN admin_roles.is_system IS 'true=삭제·수정할 수 없는 기본 역할';

CREATE TABLE admin_account_roles (
    admin_id BIGINT NOT NULL REFERENCES admin_accounts (id) ON DELETE CASCADE,
    role_id  BIGINT NOT NULL REFERENCES admin_roles (id)    ON DELETE RESTRICT,
    PRIMARY KEY (admin_id, role_id)
);
COMMENT ON TABLE admin_account_roles IS '관리자-역할 관계(여러 역할을 가지면 허용 항목의 합집합)';

CREATE TABLE admin_role_pages (
    role_id  BIGINT      NOT NULL REFERENCES admin_roles (id) ON DELETE CASCADE,
    page_key VARCHAR(40) NOT NULL,
    PRIMARY KEY (role_id, page_key)
);
COMMENT ON TABLE  admin_role_pages          IS '역할이 접근할 수 있는 권한 항목(허용 목록)';
COMMENT ON COLUMN admin_role_pages.page_key IS '권한 항목 키. 목록의 원본은 src/domain/admin-pages.ts';

CREATE TABLE admin_sessions (
    id         BIGSERIAL   PRIMARY KEY,
    admin_id   BIGINT      REFERENCES admin_accounts (id) ON DELETE CASCADE,
    token_hash CHAR(64)    NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE  admin_sessions          IS '관리자 로그인 세션(토큰 해시만 저장)';
COMMENT ON COLUMN admin_sessions.admin_id IS 'NULL=환경변수(ADMIN_ID) 내장 최고관리자의 세션';

INSERT INTO admin_roles (name, display_name, is_system) VALUES ('superAdmin', '최고관리자', true);
INSERT INTO admin_roles (name, display_name)            VALUES ('admin', '운영 관리자');
INSERT INTO admin_role_pages (role_id, page_key)
SELECT id, 'members' FROM admin_roles WHERE name = 'admin';
