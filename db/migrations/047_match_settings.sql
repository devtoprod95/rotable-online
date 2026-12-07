-- 소개 추천 설정(관리자 "추천 설정" 화면). 한 행(id=1)만 둔다. 기본값의 원본은 이 컬럼 DEFAULT 이고, 행이 없으면 앱이 기본값으로 만든다(upsert).
-- 정렬 기준 키·이름의 원본은 src/features/introduction/domain/recommend-settings.ts(RECOMMEND_SORTS).
-- "받는 회원의 중요 조건을 모두 충족해야 추천"은 소개의 1원칙이라 설정하지 않는다(항상 맨 앞).
CREATE TABLE match_settings (
    id                 SMALLINT    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    sort_keys          TEXT[]      NOT NULL DEFAULT '{reverse_picks,reverse_all,recent,score,ok_count,newest}',
    recent_active_days SMALLINT    NOT NULL DEFAULT 7,
    chosen_points      SMALLINT    NOT NULL DEFAULT 1,
    admin_id           BIGINT      REFERENCES admin_accounts (id) ON DELETE SET NULL,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
COMMENT ON TABLE  match_settings                    IS '소개 추천 설정(한 행). 관리자 추천 설정 화면에서 고친다';
COMMENT ON COLUMN match_settings.sort_keys          IS '켠 정렬 기준을 우선순위대로: reverse_picks(상대 중요 조건) | reverse_all(상대 전체 선호 조건) | recent(최근 접속) | score(점수) | ok_count(받은 매칭 희망 수) | newest(최근 가입). 없는 키 = 끔';
COMMENT ON COLUMN match_settings.recent_active_days IS '"최근 접속"으로 보는 기간(일)';
COMMENT ON COLUMN match_settings.chosen_points      IS '매칭 희망을 받을 때 더하는 점수. 바꾸면 그 뒤로 받는 매칭 희망부터 적용(이미 쌓인 기록은 그대로)';
COMMENT ON COLUMN match_settings.admin_id           IS '마지막으로 고친 관리자. NULL = 아직 고친 적 없거나 그 계정이 지워짐';
