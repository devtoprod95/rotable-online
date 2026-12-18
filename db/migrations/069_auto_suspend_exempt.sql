ALTER TABLE member_accounts ADD COLUMN auto_suspend_exempt BOOLEAN NOT NULL DEFAULT FALSE;
COMMENT ON COLUMN member_accounts.auto_suspend_exempt IS '자동 정지 면제. 소개·결제 기한과 운영진의 직접 정지는 그대로 적용';
