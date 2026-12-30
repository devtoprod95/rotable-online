-- 작업 목록과 주기는 SYSTEM_JOBS 에 둔다. 꺼 둔 작업만 저장하므로 기존 작업과 새 작업은 기본 ON이다.
CREATE TABLE system_job_pauses (
    job_key   VARCHAR(50) PRIMARY KEY,
    paused_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE system_job_pauses IS '자동 실행을 끈 예약 작업. 다시 켜면 행을 지운다. 수동 실행에는 영향 없음';
COMMENT ON COLUMN system_job_pauses.job_key IS 'SYSTEM_JOBS 에 정의한 작업 키';
COMMENT ON COLUMN system_job_pauses.paused_at IS '자동 실행을 끈 시각';
