-- 홍보 설정(한 행, id=1). 회원 화면의 오프라인 로테이블 홍보 카드(메인·로그인·홈·내 정보)가 여는 주소.
-- 기본값의 원본은 이 컬럼 DEFAULT 이고, 행이 없으면 앱이 기본값으로 만든다(upsert). 관리자 기타 > 홍보 설정(/admin/marketing)에서 고친다.
CREATE TABLE marketing_settings (
    id                SMALLINT     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    offline_event_url VARCHAR(300) NOT NULL DEFAULT 'https://www.frip.co.kr/products/193812',
    admin_id          BIGINT       REFERENCES admin_accounts (id) ON DELETE SET NULL,
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
COMMENT ON TABLE  marketing_settings                   IS '홍보 설정(한 행)';
COMMENT ON COLUMN marketing_settings.offline_event_url IS '오프라인 로테이블 신청 페이지 주소(https). 빈 문자열 = 홍보 카드를 숨김';
COMMENT ON COLUMN marketing_settings.admin_id          IS '마지막으로 고친 관리자. NULL = 아직 고친 적 없거나 그 계정이 지워짐';
