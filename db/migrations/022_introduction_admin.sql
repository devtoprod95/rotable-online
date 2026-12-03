-- 소개한 관리자 기록. 소개 이력 화면(/admin/introductions)에서 "누가 소개했는가"를 보여 주기 위해 match_introductions 에 admin_id 를 둔다.
-- 소개 시각(created_at)·응답(response, responded_at)은 이미 저장돼 있고, 매칭 성사(서로 OK)는 저장하지 않고 양쪽 행의 response 가 모두 ok 인가로 판정한다.

ALTER TABLE match_introductions ADD COLUMN admin_id BIGINT REFERENCES admin_accounts (id) ON DELETE SET NULL;
CREATE INDEX match_introductions_created_idx ON match_introductions (created_at DESC, id DESC);
COMMENT ON COLUMN match_introductions.admin_id IS '소개한 관리자. NULL=이 컬럼이 생기기 전에 소개한 기록이거나 그 관리자 계정이 지워짐';
