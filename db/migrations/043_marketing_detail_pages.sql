-- 판매 플랫폼(프립·문토) 상세페이지 저장본. 관리자 "상세페이지 만들기"에서 HTML 을 고쳐 이름을 붙여 저장하고 다시 불러온다.
-- 기본 틀은 코드(DetailPageArtwork)가 서비스 상수·이용권으로 그때그때 만들고, 이 테이블은 운영진이 고친 결과(스냅샷)만 보관한다.
CREATE TABLE marketing_detail_pages (
    id         BIGSERIAL    PRIMARY KEY,
    platform   VARCHAR(20)  NOT NULL,
    title      VARCHAR(100) NOT NULL,
    html       TEXT         NOT NULL,
    admin_id   BIGINT       REFERENCES admin_accounts (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX marketing_detail_pages_platform_idx ON marketing_detail_pages (platform, updated_at DESC);
COMMENT ON TABLE  marketing_detail_pages          IS '판매 플랫폼 상세페이지 저장본(운영진이 고친 HTML 스냅샷). 기본 틀의 원본은 코드(DetailPageArtwork)';
COMMENT ON COLUMN marketing_detail_pages.platform IS '올릴 플랫폼: frip(프립) | munto(문토). 값 목록의 원본은 DETAIL_PLATFORMS(src/features/marketing/domain/detail-page.ts)';
COMMENT ON COLUMN marketing_detail_pages.title    IS '저장 이름(운영진이 붙임)';
COMMENT ON COLUMN marketing_detail_pages.html     IS '저장 시점의 상세페이지 HTML 전체(스냅샷). 저장 뒤 서비스 정책·이용권이 바뀌어도 자동으로 바뀌지 않는다';
COMMENT ON COLUMN marketing_detail_pages.admin_id IS '마지막으로 저장한 관리자. NULL = 그 관리자 계정이 지워짐';
