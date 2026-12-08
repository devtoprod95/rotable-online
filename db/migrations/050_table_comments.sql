-- 테이블 COMMENT 가 없던 테이블에 설명을 단다(구조는 바꾸지 않는다).
COMMENT ON TABLE member_accounts   IS '회원 로그인 계정(휴대폰 번호·비밀번호·상태·로그인 기록). 소개에 쓰는 정보는 member_profiles 에 있다';
COMMENT ON TABLE member_profiles   IS '회원 소개용 정보(이름·나이·키·직업·선호 조건 등). 계정당 한 행이고 탈퇴하면 지운다';
COMMENT ON TABLE member_photos     IS '회원 사진(얼굴·스타일·신분증·직업 증명)의 파일 위치와 순서. 파일 자체는 UPLOAD_DIR 또는 S3 에 있다';
COMMENT ON TABLE member_sessions   IS '회원 로그인 세션(토큰 해시·만료 시각)';
COMMENT ON TABLE system_job_runs   IS '예약 작업 실행 기록(작업 목록·주기의 원본은 코드 SYSTEM_JOBS)';
COMMENT ON TABLE system_logs       IS '느린 쿼리(slow_query)와 서버 오류(error) 기록. 14일이 지나면 예약 작업(purge-system-logs)이 지운다';
COMMENT ON TABLE schema_migrations IS '실행을 마친 마이그레이션 파일 목록(scripts/migrate.mjs 가 관리)';
