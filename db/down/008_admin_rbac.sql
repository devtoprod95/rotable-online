-- 008_admin_rbac.sql 되돌리기. 수동 실행 전용. 관리자 계정·역할·권한·세션이 모두 사라진다.
SET search_path TO public_online;

DROP TABLE IF EXISTS admin_sessions;
DROP TABLE IF EXISTS admin_role_pages;
DROP TABLE IF EXISTS admin_account_roles;
DROP TABLE IF EXISTS admin_roles;
DROP TABLE IF EXISTS admin_accounts;
DELETE FROM schema_migrations WHERE name = '008_admin_rbac.sql';
