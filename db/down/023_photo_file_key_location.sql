-- 023_photo_file_key_location.sql 되돌리기. 수동 실행 전용. 컬럼 설명만 되돌린다(이미 저장된 전체 위치 값은 그대로이므로 코드도 되돌리면 읽을 수 없다).
SET search_path TO public_online;

COMMENT ON COLUMN member_photos.file_key IS 'UPLOAD_DIR 아래 파일명. 파일의 유일한 위치 정보';
DELETE FROM schema_migrations WHERE name = '023_photo_file_key_location.sql';
