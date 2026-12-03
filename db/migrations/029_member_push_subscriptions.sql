-- 웹 푸시(PWA) 구독. 회원이 기기에서 "알림 받기"를 누르면 브라우저가 주는 주소(endpoint)와 암호화 키를 저장한다.
-- 한 회원이 여러 기기를 쓸 수 있어 회원당 여러 행이다. 기기 주소는 브라우저마다 하나라 UNIQUE 다(다른 회원이 같은 기기로 다시 켜면 그 회원으로 옮긴다).
-- 보낼 때 푸시 서버가 404·410(만료)을 돌려주면 그 행을 지운다.

CREATE TABLE member_push_subscriptions (
    id         BIGSERIAL    PRIMARY KEY,
    member_id  BIGINT       NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    endpoint   TEXT         NOT NULL UNIQUE,
    p256dh     VARCHAR(200) NOT NULL,
    auth       VARCHAR(100) NOT NULL,
    user_agent VARCHAR(300) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX member_push_subscriptions_member_id_idx ON member_push_subscriptions (member_id);

COMMENT ON TABLE  member_push_subscriptions            IS '웹 푸시 구독(기기별). 알림을 끄거나 만료되면 행을 지운다';
COMMENT ON COLUMN member_push_subscriptions.endpoint   IS '브라우저 푸시 서버 주소(기기마다 하나)';
COMMENT ON COLUMN member_push_subscriptions.p256dh     IS '푸시 내용 암호화용 공개 키(브라우저가 줌)';
COMMENT ON COLUMN member_push_subscriptions.auth       IS '푸시 내용 암호화용 인증 비밀값(브라우저가 줌)';
COMMENT ON COLUMN member_push_subscriptions.user_agent IS '구독한 기기의 브라우저 정보(확인용). 빈 문자열=알 수 없음';
