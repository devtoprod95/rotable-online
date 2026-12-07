-- 047_match_settings.sql 되돌리기. 수동 실행 전용. 추천 설정이 지워지고 코드 기본값으로 돌아가지 않는다(테이블이 없으면 추천 화면이 실패하므로 코드도 함께 되돌린다).
SET search_path TO public_online;

DROP TABLE IF EXISTS match_settings;
DELETE FROM schema_migrations WHERE name = '047_match_settings.sql';
