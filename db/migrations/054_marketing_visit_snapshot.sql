-- 유입 경로 방문자의 스냅샷. 접속 기록(marketing_visits)은 7일 안에 가입하지 않으면 지우므로(VISIT_KEEP_DAYS),
-- 지우기 전에 날짜·경로별 합계만 이 테이블에 남겨 7일보다 긴 기간(30일·전체)의 방문자 수를 계속 볼 수 있게 한다.
--
-- 원본: 최근 7일(보관 기간) 안의 접속은 marketing_visits 가 원본이다. 이 테이블은 보관 기간이 지난 날짜의 집계(원본이 지워진 뒤에는 이쪽이 유일한 기록)다.
-- 채우는 시점: 예약 작업 purge-system-logs 가 매일 새벽 3시에 보관 기간이 지난 날짜를 하루 단위로 한 번만 넣고, 그 뒤 접속 기록을 지운다(snapshotAndPurgeVisits).
-- 화면은 보관 기간 안은 marketing_visits, 그 이전 날짜는 이 테이블을 읽는다. 같은 날짜를 두 곳에서 읽지 않는다.

CREATE TABLE marketing_visit_snapshot (
    visit_date DATE        NOT NULL,
    source     VARCHAR(10) NOT NULL,
    visits     INTEGER     NOT NULL DEFAULT 0,
    visitors   INTEGER     NOT NULL DEFAULT 0,
    PRIMARY KEY (visit_date, source)
);
COMMENT ON TABLE  marketing_visit_snapshot            IS '유입 경로 방문자의 스냅샷(한국 시간 날짜 기준). 보관 기간이 지나 지운 접속 기록(marketing_visits)의 합계. 보관 기간 안의 날짜는 이 테이블에 없고 marketing_visits 가 원본이다';
COMMENT ON COLUMN marketing_visit_snapshot.visit_date IS '접속한 날짜(Asia/Seoul)';
COMMENT ON COLUMN marketing_visit_snapshot.source     IS '유입 경로. marketing_visits.source 와 같은 값';
COMMENT ON COLUMN marketing_visit_snapshot.visits     IS '그날 접속 기록 수';
COMMENT ON COLUMN marketing_visit_snapshot.visitors   IS '그날 고유 방문자 수(visitor_key). 여러 날을 합하면 다른 날 다시 온 같은 사람이 중복으로 세어진다';

-- 되돌리기: DROP TABLE marketing_visit_snapshot;
