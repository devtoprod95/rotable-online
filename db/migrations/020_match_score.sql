-- 회원 점수제: 소개할 때 인기 있는 회원을 구분하는 점수.
--
-- 원본: match_score_entries(점수 변동 기록). 한 행 = 점수를 더하거나 뺀 1건(항목·점수·이유·관리자). 기록은 추가만 하고 고치거나 지우지 않는다(되돌리려면 반대 점수를 추가한다).
-- 합계: member_accounts.match_score = 그 회원의 match_score_entries.points 합계. 소개 후보를 점수순으로 정렬할 때 매번 합산하지 않으려고 둔 복사본이다.
--       기록을 추가하면 아래 트리거가 합계에 같은 점수를 더한다. 앱 코드가 합계를 직접 고치는 경로는 없다.
--       어긋났는지 확인하는 식: SELECT a.id FROM member_accounts a WHERE a.match_score <> COALESCE((SELECT SUM(e.points) FROM match_score_entries e WHERE e.member_id = a.id), 0);
-- 지금 항목은 'admin'(운영진이 직접 준 점수)뿐이다. 항목은 src/domain/match-score.ts 한 곳에서 늘린다.

CREATE TABLE match_score_entries (
    id         BIGSERIAL    PRIMARY KEY,
    member_id  BIGINT       NOT NULL REFERENCES member_accounts (id) ON DELETE CASCADE,
    item       VARCHAR(20)  NOT NULL DEFAULT 'admin',
    points     SMALLINT     NOT NULL,
    reason     VARCHAR(200) NOT NULL,
    admin_id   BIGINT       REFERENCES admin_accounts (id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT match_score_entries_points_check CHECK (points <> 0)
);
CREATE INDEX match_score_entries_member_idx ON match_score_entries (member_id, id DESC);
COMMENT ON TABLE  match_score_entries          IS '회원 점수 변동 기록(원본). 추가만 하고 고치거나 지우지 않는다. 합계는 member_accounts.match_score';
COMMENT ON COLUMN match_score_entries.item     IS '점수 항목: admin=운영진이 직접 줌(항목 이름은 src/domain/match-score.ts)';
COMMENT ON COLUMN match_score_entries.points   IS '더한 점수. 양수=올림, 음수=내림';
COMMENT ON COLUMN match_score_entries.reason   IS '점수를 준 이유';
COMMENT ON COLUMN match_score_entries.admin_id IS '점수를 준 관리자. NULL=그 관리자 계정이 지워졌거나 시스템이 자동으로 준 점수';

ALTER TABLE member_accounts ADD COLUMN match_score INTEGER NOT NULL DEFAULT 0;
CREATE INDEX member_accounts_match_score_idx ON member_accounts (match_score DESC);
COMMENT ON COLUMN member_accounts.match_score IS '점수 합계(복사본). 원본은 match_score_entries.points 의 합계이고, 기록이 추가될 때 트리거가 같이 더한다. 직접 고치지 않는다';

CREATE FUNCTION match_score_entries_add_total() RETURNS trigger AS $$
BEGIN
    UPDATE member_accounts SET match_score = match_score + NEW.points WHERE id = NEW.member_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER match_score_entries_after_insert
    AFTER INSERT ON match_score_entries
    FOR EACH ROW EXECUTE FUNCTION match_score_entries_add_total();
