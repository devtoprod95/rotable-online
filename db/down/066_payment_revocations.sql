-- 066_payment_revocations.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다(보유 매칭권·선호 조건 계산이 이 표를 읽는다). 회수 기록이 사라져 회수한 수량이 다시 보유로 잡힌다.
SET search_path TO public_online;

DROP TABLE IF EXISTS payment_revocations;
DELETE FROM schema_migrations WHERE name = '066_payment_revocations.sql';
