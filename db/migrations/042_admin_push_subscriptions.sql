-- 관리자 앱(PWA) 웹 푸시 구독. 신규 가입·재승인 요청·회원 정지·예약 작업 실패를 운영진 기기로 알린다(src/domain/admin-push.ts).
CREATE TABLE admin_push_subscriptions (
    id         BIGSERIAL     PRIMARY KEY,
    admin_id   BIGINT        NOT NULL REFERENCES admin_accounts (id) ON DELETE CASCADE,
    endpoint   VARCHAR(2000) NOT NULL UNIQUE,
    p256dh     VARCHAR(200)  NOT NULL,
    auth       VARCHAR(100)  NOT NULL,
    user_agent VARCHAR(300)  NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX admin_push_subscriptions_admin_idx ON admin_push_subscriptions (admin_id);
COMMENT ON TABLE  admin_push_subscriptions            IS '관리자 기기의 웹 푸시 구독. 같은 기기(endpoint)는 한 행이고, 마지막으로 알림을 켠 관리자의 것이다';
COMMENT ON COLUMN admin_push_subscriptions.user_agent IS '알림을 켠 브라우저 정보(어느 기기인지 구분용)';
