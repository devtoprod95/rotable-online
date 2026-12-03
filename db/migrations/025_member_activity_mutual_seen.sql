-- 1) 회원별 최근 활동 시각. 로그인 후 화면·API 를 쓸 때 갱신한다(1분에 한 번만, 관리자 대행 로그인은 기록하지 않는다).
--    "마지막 로그인(last_login_at)"과 달리 로그인 없이 세션이 이어져도 갱신된다. 가입 직후는 가입 시각이다.
ALTER TABLE member_accounts ADD COLUMN last_active_at TIMESTAMPTZ NOT NULL DEFAULT now();
UPDATE member_accounts SET last_active_at = COALESCE(last_login_at, created_at);
COMMENT ON COLUMN member_accounts.last_active_at IS '최근 활동 시각. 로그인한 회원이 화면·API 를 쓸 때 1분 간격으로 갱신. 초기값=마지막 로그인 또는 가입 시각';

-- 2) 내가 선택한 분이 서로 OK 가 됐을 때 회원이 확인했는가. 서로 OK 여부 자체는 저장하지 않고(양쪽 행의 response 로 판정),
--    "확인함"만 내가 OK 한 행(member_id = 나)에 기록한다.
ALTER TABLE match_introductions ADD COLUMN mutual_seen_at TIMESTAMPTZ;
COMMENT ON COLUMN match_introductions.mutual_seen_at IS '내가 OK 한 소개가 서로 OK 가 된 것을 확인한 시각. NULL=아직 확인하지 않음(서로 OK 가 아니면 의미 없음)';

-- 이미 서로 OK 인 기존 건은 새 알림으로 뜨지 않게 확인한 것으로 채운다.
UPDATE match_introductions a
   SET mutual_seen_at = now()
 WHERE a.response = 'ok'
   AND EXISTS (SELECT 1 FROM match_introductions b WHERE b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = 'ok');
