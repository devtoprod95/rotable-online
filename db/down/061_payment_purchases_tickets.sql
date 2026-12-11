-- 061_payment_purchases_tickets.sql 되돌리기. 수동 실행 전용. 코드도 함께 되돌린다.
-- 이름만 예전으로 돌린다(데이터는 그대로). 주석은 새 내용이 남는다.
SET search_path TO public_online;

ALTER TABLE payment_refunds RENAME COLUMN ticket_id TO order_id;
ALTER TABLE payment_tickets RENAME COLUMN purchase_id TO grant_id;
ALTER TABLE payment_tickets RENAME TO payment_orders;
ALTER TABLE payment_purchases RENAME TO payment_grants;

DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT c.conrelid::regclass::text AS tbl, c.conname AS old_name,
               replace(replace(replace(replace(c.conname, 'payment_purchases', 'payment_grants'), 'payment_tickets', 'payment_orders'), '_purchase_', '_grant_'), 'payment_refunds_ticket_id', 'payment_refunds_order_id') AS new_name
          FROM pg_constraint c
          JOIN pg_namespace n ON n.oid = c.connamespace
         WHERE n.nspname = current_schema()
           AND c.conrelid::regclass::text IN ('payment_grants', 'payment_orders', 'payment_refunds')
    LOOP
        IF r.old_name <> r.new_name THEN
            EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', r.tbl, r.old_name, r.new_name);
        END IF;
    END LOOP;

    FOR r IN
        SELECT i.relname AS old_name,
               replace(replace(replace(i.relname, 'payment_purchases', 'payment_grants'), 'payment_tickets', 'payment_orders'), '_purchase_', '_grant_') AS new_name
          FROM pg_class i
          JOIN pg_namespace n ON n.oid = i.relnamespace
         WHERE n.nspname = current_schema() AND i.relkind = 'i'
           AND (i.relname LIKE 'payment\_purchases%' OR i.relname LIKE 'payment\_tickets%')
    LOOP
        IF r.old_name <> r.new_name THEN
            EXECUTE format('ALTER INDEX %I RENAME TO %I', r.old_name, r.new_name);
        END IF;
    END LOOP;
END $$;

ALTER SEQUENCE payment_purchases_id_seq RENAME TO payment_grants_id_seq;
ALTER SEQUENCE payment_tickets_id_seq RENAME TO payment_orders_id_seq;

DELETE FROM schema_migrations WHERE name = '061_payment_purchases_tickets.sql';
