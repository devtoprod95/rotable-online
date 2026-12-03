-- member_photos.file_key 에 파일의 전체 위치를 저장한다.
-- Firebase(gs://버킷/rotable-online/dev|prod/년/월/파일), S3(s3://버킷/경로)로 저장한 사진은 전체 위치를 넣어, 개발과 운영이 같은 DB 를 쓸 때
-- 개발에서도 운영 사진을 읽을 수 있게 한다. 로컬 저장은 예전처럼 상대 경로만 저장한다. 예전 상대 경로도 그대로 읽는다(데이터 이전 없음).
COMMENT ON COLUMN member_photos.file_key IS '파일의 유일한 위치 정보. gs://버킷/경로(Firebase) 또는 s3://버킷/경로(S3)이면 그 위치에서 읽고, 상대 경로이면 지금 환경의 저장소(UPLOAD_DIR 또는 prefix) 아래에서 읽는다';
