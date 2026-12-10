-- 유입 경로에 네이버(naver)를 추가한다. source 컬럼에는 값 제한(CHECK)이 없고 길이(VARCHAR(10))에도 맞으므로 컬럼 설명만 고친다.
-- 값 목록의 원본은 TRAFFIC_SOURCE(src/features/marketing/domain/traffic-source.ts)다.

COMMENT ON COLUMN marketing_visits.source IS '유입 경로: munto(문토) | frip(프립) | naver(네이버) | offline(오프라인 로테이블) | other(그 밖의 ?src= 값) | direct(?src= 없음). 값 목록의 원본은 TRAFFIC_SOURCE(src/features/marketing/domain/traffic-source.ts)';
COMMENT ON COLUMN marketing_detail_pages.platform IS '올릴 플랫폼: frip(프립) | munto(문토) | naver(네이버). 값 목록의 원본은 DETAIL_PLATFORMS(src/features/marketing/domain/detail-page.ts)';

-- down:
--   COMMENT ON COLUMN marketing_visits.source IS '유입 경로: munto(문토) | frip(프립) | offline(오프라인 로테이블) | other(그 밖의 ?src= 값) | direct(?src= 없음). 값 목록의 원본은 TRAFFIC_SOURCE(src/features/marketing/domain/traffic-source.ts)';
--   COMMENT ON COLUMN marketing_detail_pages.platform IS '올릴 플랫폼: frip(프립) | munto(문토). 값 목록의 원본은 DETAIL_PLATFORMS(src/features/marketing/domain/detail-page.ts)';
