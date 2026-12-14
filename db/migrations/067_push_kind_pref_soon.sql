-- 푸시 알림 종류에 pref_soon(선호 조건 저장 기한 하루 전)을 추가한다. 컬럼 설명만 바뀌고 데이터는 그대로다.
COMMENT ON COLUMN member_push_notifications.kind IS '알림 종류(PUSH_KIND): introduction, chosen_me, mutual, plan_confirmed, match_confirmed, contact_open, refunded, approved, rejected, deadline_soon, no_reply_soon, pref_soon, no_reply_back, suspended, test, admin_message(운영진이 직접 보냄. 30일 보관)';
