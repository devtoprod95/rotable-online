-- 064_payment_comments.sql 되돌리기. 주석만 바꾼 마이그레이션이라 기록만 지운다(주석은 그대로 둔다).
SET search_path TO public_online;

DELETE FROM schema_migrations WHERE name = '064_payment_comments.sql';
