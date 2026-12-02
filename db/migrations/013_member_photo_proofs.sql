-- 가입할 때 올리는 본인 확인용 사진(신분증, 직업 증명)을 member_photos 에 함께 저장한다.
-- 새 테이블을 만들지 않고 kind 값만 늘린다. 파일 위치(file_key)의 원본이 member_photos 한 곳이기 때문이다.
-- 신분증은 주민등록번호 뒷자리·주소를 가리고 얼굴·이름·생년월일만 보이게 올리도록 안내한다.

ALTER TABLE member_photos DROP CONSTRAINT member_photos_kind_check;
ALTER TABLE member_photos ADD  CONSTRAINT member_photos_kind_check CHECK (kind IN ('face', 'style', 'id', 'job'));

COMMENT ON COLUMN member_photos.kind IS 'face=얼굴 사진(2장), style=스타일 사진(2~4장), id=신분증 사진(1장, 관리자 확인용), job=직업 증명 사진(1장, 명함·재직 증명 등, 관리자 확인용)';
