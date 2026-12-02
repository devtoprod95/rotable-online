-- 013_member_photo_proofs.sql 되돌리기. 수동 실행 전용. 신분증·직업 증명 사진 기록이 사라진다(저장소의 파일은 따로 지워야 한다).
SET search_path TO public_online;

DELETE FROM member_photos WHERE kind IN ('id', 'job');
ALTER TABLE member_photos DROP CONSTRAINT member_photos_kind_check;
ALTER TABLE member_photos ADD  CONSTRAINT member_photos_kind_check CHECK (kind IN ('face', 'style'));
COMMENT ON COLUMN member_photos.kind IS 'face=얼굴 사진(2장), style=스타일 사진(2~4장)';

DELETE FROM schema_migrations WHERE name = '013_member_photo_proofs.sql';
