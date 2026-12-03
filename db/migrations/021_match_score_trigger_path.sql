-- 020 의 점수 합계 트리거 함수가 member_accounts 를 스키마 없이 불러서, search_path 가 public_online 이 아닌 연결(앱의 Prisma)에서는
-- "member_accounts 테이블이 없다"는 오류로 점수 기록이 실패했다. 함수가 만들어질 때의 search_path(= 마이그레이션이 쓰는 public_online)를
-- 함수에 고정해, 어떤 연결에서 실행해도 같은 스키마의 테이블을 쓰게 한다.

CREATE OR REPLACE FUNCTION match_score_entries_add_total() RETURNS trigger
    SET search_path FROM CURRENT
AS $$
BEGIN
    UPDATE member_accounts SET match_score = match_score + NEW.points WHERE id = NEW.member_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
