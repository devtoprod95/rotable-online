-- member_photos.file_key 의 UNIQUE 를 일반 인덱스로 바꾼다.
-- 더미 회원은 Firebase 공용 경로(rotable-online/shared/dummy-photos)의 사진을 복사하지 않고 위치만 가리키므로, 여러 행이 같은 file_key 를 가진다.
-- 일반 회원 사진은 저장할 때마다 고유값이 들어간 새 경로를 만들어 겹치지 않는다. 공용 사진은 파일 삭제(deletePhotos·reset-members)에서 건너뛴다.

ALTER TABLE member_photos DROP CONSTRAINT member_photos_file_key_key;
CREATE INDEX member_photos_file_key_idx ON member_photos (file_key);

COMMENT ON COLUMN member_photos.file_key IS '파일의 위치 정보. gs://버킷/경로(Firebase) 또는 s3://버킷/경로(S3)이면 그 위치에서 읽고, 상대 경로이면 지금 환경의 저장소(UPLOAD_DIR 또는 prefix) 아래에서 읽는다. 더미 회원의 공용 사진(rotable-online/shared/dummy-photos)은 여러 행이 같은 위치를 가리킨다';
