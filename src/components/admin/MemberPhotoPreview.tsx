"use client";

import { useState } from "react";
import { PhotoViewer, type GalleryPhoto } from "@/components/admin/PhotoGallery";

/**
 * 회원 목록의 사진 미리보기: 첫 사진(얼굴 사진) 1장만 보여 주고, 누르면 그 회원의 사진을 모두 넘겨 본다(얼굴·스타일 사진 표시).
 * 사진이 없으면 이름 첫 글자 아바타만 보여 주고 누를 수 없다. 행·카드 전체가 눌리는 목록에서 쓰므로 클릭이 바깥으로 번지지 않게 한다.
 */
export function MemberPhotoPreview({ name, photos }: { name: string; photos: GalleryPhoto[] }) {
  const [index, setIndex] = useState<number | null>(null);

  if (photos.length === 0) {
    return <span className="avatar" aria-label={`${name}님 사진 없음`}>{name.slice(0, 1)}</span>;
  }

  return (
    <span onClick={(e) => e.stopPropagation()}>
      <button type="button" className="adm-photo-btn" onClick={() => setIndex(0)} aria-label={`${name}님 사진 ${photos.length}장 크게 보기`}>
        <span className="avatar" style={{ backgroundImage: `url(/api/photos/${photos[0].id})` }} />
      </button>
      <PhotoViewer label={`${name}님 사진`} photos={photos} index={index} setIndex={setIndex} />
    </span>
  );
}
