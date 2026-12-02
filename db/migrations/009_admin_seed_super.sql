-- 관리자 로그인을 환경변수가 아니라 DB 계정으로만 한다.
-- 1) 환경변수 계정의 세션(admin_id NULL)을 지우고 admin_sessions.admin_id 를 NOT NULL 로 바꾼다. (이 세션은 로그인을 다시 하면 된다)
-- 2) 최초 최고관리자(devtoprod / 김도한)를 넣는다. 초기 비밀번호 1234 는 로그인한 뒤 /admin/admins 에서 바로 바꾼다.
--    password_hash 는 src/server/password.ts 와 같은 scrypt 형식이다.

DELETE FROM admin_sessions WHERE admin_id IS NULL;
ALTER TABLE admin_sessions ALTER COLUMN admin_id SET NOT NULL;
COMMENT ON COLUMN admin_sessions.admin_id IS '로그인한 관리자(admin_accounts)';

INSERT INTO admin_accounts (username, name, password_hash)
VALUES ('devtoprod', '김도한', 'scrypt$TEhdN1p2isfuGC30Y4eNtg==$DcI9FFMNyenXAeGSX4oz4xrxK4a3iyuJnHqd+oEoS3NnYRpTPCra1clpW5UPhxAct3MEOQnRUDGU7kcVtJA6AA==')
ON CONFLICT (username) DO NOTHING;

INSERT INTO admin_account_roles (admin_id, role_id)
SELECT a.id, r.id FROM admin_accounts a, admin_roles r WHERE a.username = 'devtoprod' AND r.name = 'superAdmin'
ON CONFLICT DO NOTHING;
