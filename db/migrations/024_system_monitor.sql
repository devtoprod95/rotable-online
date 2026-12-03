-- 서버 대시보드(/admin/server)용 기록 테이블. 테이블 prefix 는 system_ (인프라·운영 기록).
-- system_job_runs : 예약 작업(src/domain/system.ts 의 SYSTEM_JOBS)의 실행 기록. 작업 목록·주기의 원본은 코드이고, 여기에는 실행 결과만 쌓는다.
-- system_logs     : 느린 쿼리(slow_query)와 서버 오류(error) 기록. 14일이 지나면 예약 작업(purge-system-logs)이 지운다.

CREATE TABLE system_job_runs (
  id          BIGSERIAL    PRIMARY KEY,
  job_key     VARCHAR(50)  NOT NULL,
  trigger     VARCHAR(10)  NOT NULL DEFAULT 'schedule',
  status      VARCHAR(10)  NOT NULL DEFAULT 'running',
  message     TEXT         NOT NULL DEFAULT '',
  duration_ms INTEGER      NOT NULL DEFAULT 0,
  started_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);
CREATE INDEX system_job_runs_job_idx     ON system_job_runs (job_key, started_at DESC);
CREATE INDEX system_job_runs_started_idx ON system_job_runs (started_at DESC);
COMMENT ON COLUMN system_job_runs.trigger     IS '실행 방법: schedule(예약) | manual(관리자가 지금 실행)';
COMMENT ON COLUMN system_job_runs.status      IS '실행 상태: running(실행 중) | success(성공) | failed(실패)';
COMMENT ON COLUMN system_job_runs.message     IS '결과 요약 또는 실패 사유';
COMMENT ON COLUMN system_job_runs.finished_at IS '끝난 시각. NULL = 아직 실행 중(또는 서버가 도중에 멈춤)';

CREATE TABLE system_logs (
  id          BIGSERIAL    PRIMARY KEY,
  kind        VARCHAR(20)  NOT NULL,
  title       VARCHAR(200) NOT NULL,
  detail      TEXT         NOT NULL DEFAULT '',
  duration_ms INTEGER      NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX system_logs_kind_idx ON system_logs (kind, created_at DESC);
COMMENT ON COLUMN system_logs.kind        IS '종류: slow_query(느린 쿼리) | error(서버 오류)';
COMMENT ON COLUMN system_logs.title       IS 'slow_query 는 쿼리 앞부분, error 는 오류 메시지';
COMMENT ON COLUMN system_logs.detail      IS 'error 는 요청 경로·라우트·digest·스택. 쿼리 값(전화번호 등)과 헤더·쿠키는 남기지 않는다';
COMMENT ON COLUMN system_logs.duration_ms IS 'slow_query 의 걸린 시간(ms). error 는 0';
