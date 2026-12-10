"use client";

import { useState } from "react";
import { PhotoViewer, type GalleryPhoto } from "@/features/member/components/PhotoGallery";

/**
 * 사진 미리보기: 첫 사진(얼굴 사진) 1장만 불러와 보여 주고, 누르면 그 회원의 사진을 모두 넘겨 본다(얼굴·스타일 사진 표시).
 * - avatar(기본): 회원 목록용 동그란 아바타. 사진이 없으면 이름 첫 글자.
 * - thumb: 작은 세로 사진. cover: 카드 위쪽을 꽉 채우는 3:4 사진(소개 후보 카드).
 *   두 경우 모두 사진이 2장 이상이면 장수를 표시하고, 사진이 없으면 기본 이미지.
 * 행·카드 전체가 눌리는 목록에서 쓰므로 클릭이 바깥으로 번지지 않게 한다.
 */
export function MemberPhotoPreview({ name, photos, variant = "avatar" }: { name: string; photos: GalleryPhoto[]; variant?: "avatar" | "thumb" | "cover" }) {
  const [index, setIndex] = useState<number | null>(null);

  const width      = variant === "cover" ? 480 : variant === "thumb" ? 240 : 96; // 서버가 이 너비로 줄여 준다(photo-thumb.ts)
  const imageClass = variant === "cover" ? "adm-photo-cover" : "adm-photo adm-photo-sm";

  if (photos.length === 0) {
    return variant === "avatar"
      ? <span className="avatar" aria-label={`${name}님 사진 없음`}>{name.slice(0, 1)}</span>
      : <span className={`${imageClass} adm-photo-empty`} role="img" aria-label={`${name}님 사진 없음`}><i className="ti ti-user" /></span>;
  }

  return (
    <span className={variant === "cover" ? "d-block" : undefined} onClick={(e) => e.stopPropagation()}>
      <button type="button" className={`adm-photo-btn position-relative${variant === "cover" ? " d-block w-100" : ""}`} onClick={() => setIndex(0)} aria-label={`${name}님 사진 ${photos.length}장 크게 보기`}>
        {variant !== "avatar" ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${photos[0].id}?w=${width}`} alt={`${name}님 얼굴 사진`} className={imageClass} loading="lazy" decoding="async" />
            {photos.length > 1 ? <span className="adm-photo-count"><i className="ti ti-photo" />{photos.length}</span> : null}
          </>
        ) : (
          <span className="avatar" style={{ backgroundImage: `url(/api/photos/${photos[0].id}?w=${width})` }} />
        )}
      </button>
      <PhotoViewer label={`${name}님 사진`} photos={photos} index={index} setIndex={setIndex} />
    </span>
  );
}
