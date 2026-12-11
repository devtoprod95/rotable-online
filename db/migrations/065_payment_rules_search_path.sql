-- 063 의 결제 규칙 트리거 함수가 테이블을 스키마 없이 부른다. 앱(Prisma 어댑터)은 search_path 를 바꾸지 않아 public 에서 찾다가 TableDoesNotExist 가 난다.
-- 021(match_score 트리거)과 같은 방법으로, 함수마다 마이그레이션을 실행한 스키마(public_online 또는 테스트 스키마)를 search_path 로 고정한다.

ALTER FUNCTION payment_check_refund_total(BIGINT, BIGINT) SET search_path FROM CURRENT;
ALTER FUNCTION payment_tickets_check()                    SET search_path FROM CURRENT;
ALTER FUNCTION payment_purchases_check()                  SET search_path FROM CURRENT;
ALTER FUNCTION payment_refunds_check()                    SET search_path FROM CURRENT;
