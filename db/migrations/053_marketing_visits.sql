-- 유입 경로 추적. 안내 링크의 ?src= 값(문토·프립·오프라인 등)으로 홈 접속을 기록하고, 가입한 회원에게 어느 접속에서 왔는지 연결한다.
--
-- 단일 저장: 접속 경로의 원본은 marketing_visits 한 곳이다. 회원에게는 경로 문자열을 복사하지 않고 접속 기록 id(signup_visit_id)만 연결한다.
-- 접속 수·가입 수·승인 수·결제 수는 저장하지 않고 관리자 화면(/admin/traffic)이 조회할 때 계산한다.
-- 개인정보: IP·기기 정보는 저장하지 않는다. visitor_key 는 브라우저가 만든 임의의 값이라 사람을 알아볼 수 없다.

CREATE TABLE marketing_visits (
    id          BIGSERIAL   PRIMARY KEY,
    source      VARCHAR(10) NOT NULL DEFAULT 'direct',
    visitor_key UUID        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX marketing_visits_created_idx ON marketing_visits (created_at DESC);
CREATE INDEX marketing_visits_source_idx  ON marketing_visits (source, created_at DESC);
COMMENT ON TABLE  marketing_visits             IS '홈 접속 기록(유입 경로 추적). 한 브라우저 세션에서 경로마다 1건. 가입 연결은 member_accounts.signup_visit_id. 7일 안에 가입하지 않은 기록은 예약 작업이 지운다(VISIT_KEEP_DAYS). 지우기 전에 스냅샷를 marketing_visit_snapshot 에 스냅샷으로 남긴다';
COMMENT ON COLUMN marketing_visits.source      IS '유입 경로: munto(문토) | frip(프립) | offline(오프라인 로테이블) | other(그 밖의 ?src= 값) | direct(?src= 없음). 값 목록의 원본은 TRAFFIC_SOURCE(src/features/marketing/domain/traffic-source.ts)';
COMMENT ON COLUMN marketing_visits.visitor_key IS '방문자 구분용 임의의 값(브라우저가 만들어 보관). 같은 사람의 재방문을 하나로 세는 데만 쓴다. 사람을 알아볼 수 없다';

ALTER TABLE member_accounts ADD COLUMN signup_visit_id BIGINT REFERENCES marketing_visits (id) ON DELETE SET NULL;
CREATE INDEX member_accounts_signup_visit_idx ON member_accounts (signup_visit_id);
COMMENT ON COLUMN member_accounts.signup_visit_id IS '가입 직전 홈 접속 기록(marketing_visits). 유입 경로의 원본은 그 행의 source. NULL = 접속 기록 없이 가입(추적 도입 전 가입, 쿠키 차단, 이미 지워진 기록)';

-- 되돌리기:
--   ALTER TABLE member_accounts DROP COLUMN signup_visit_id;
--   DROP TABLE marketing_visits;
