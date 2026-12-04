-- 오픈 기념 이벤트(승인할 때 첫 이용권 자동 지급) 설정을 없앤다. 이용권은 승인 화면의 "함께 지급"이나 회원 상세의 지급으로 직접 준다.
ALTER TABLE payment_settings DROP COLUMN open_event_enabled;
