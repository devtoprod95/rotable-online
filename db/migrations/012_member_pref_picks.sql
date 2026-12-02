-- 승인된 회원이 자신의 선호 조건 중에서 "중요하게 보는 조건"으로 고른 항목. 개수는 운영진이 승인할 때 정한 member_accounts.pref_pick_limit 까지.
-- 선호 조건의 값은 member_profiles(pref_*)가 원본이고, 이 테이블은 어느 항목을 골랐는지만 저장한다.
-- 항목 목록과 이름은 코드(src/domain/pref-items.ts)가 원본이다.

CREATE TABLE member_pref_picks (
    member_id  BIGINT      NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    pref_key   VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (member_id, pref_key)
);
COMMENT ON TABLE  member_pref_picks          IS '회원이 고른 중요 선호 조건';
COMMENT ON COLUMN member_pref_picks.pref_key IS '선호 항목 키(age, region, height, smoker, drink, religion, education, income, asset, car, home). 원본은 src/domain/pref-items.ts';
