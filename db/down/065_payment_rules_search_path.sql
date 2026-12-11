-- 065_payment_rules_search_path.sql 되돌리기. 수동 실행 전용. 되돌리면 앱에서 결제·환불을 쓸 때 다시 TableDoesNotExist 가 난다.
SET search_path TO public_online;

ALTER FUNCTION payment_check_refund_total(BIGINT, BIGINT) RESET search_path;
ALTER FUNCTION payment_tickets_check()                    RESET search_path;
ALTER FUNCTION payment_purchases_check()                  RESET search_path;
ALTER FUNCTION payment_refunds_check()                    RESET search_path;

DELETE FROM schema_migrations WHERE name = '065_payment_rules_search_path.sql';
