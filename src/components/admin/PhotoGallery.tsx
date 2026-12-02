"use client";

import { useEffect, useState } from "react";

/**
 * 회원 사진 줄. 사진을 누르면 모달로 크게 보이고, 좌우 화살표(키보드 ← →)로 같은 줄의 다른 사진을 넘겨 본다.
 * Escape 나 바깥을 누르면 닫는다. (관리자용이라 Tabler/Bootstrap 모달 클래스만 쓴다)
 */
export function PhotoGallery({ label, photos }: { label: string; photos: { id: number }[] }) {
  const [index, setIndex] = useState<number | null>(null);

  useEffect(() => {
    if (index === null) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIndex(null);
      } else if (e.key === "ArrowLeft") {
        setIndex((i) => (i === null ? i : (i + photos.length - 1) % photos.length));
      } else if (e.key === "ArrowRight") {
        setIndex((i) => (i === null ? i : (i + 1) % photos.length));
      }
    };
    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [index, photos.length]);

  // 모달이 열려 있는 동안 뒤 화면은 스크롤되지 않게 하고, 긴 사진은 모달 안에서 스크롤한다.
  useEffect(() => {
    if (index === null) {
      return;
    }

    document.body.classList.add("modal-open");

    return () => document.body.classList.remove("modal-open");
  }, [index === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const many = photos.length > 1;

  return (
    <div>
      <div className="text-secondary small mb-1">{label}</div>
      {photos.length === 0 ? <div className="text-secondary">사진이 없어요.</div> : null}
      <div className="d-flex flex-wrap gap-2">
        {photos.map((photo, i) => (
          <button key={photo.id} type="button" className="adm-photo-btn" onClick={() => setIndex(i)} aria-label={`${label} ${i + 1} 크게 보기`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/photos/${photo.id}`} alt={`${label} ${i + 1}`} className="adm-photo" />
          </button>
        ))}
      </div>

      {index !== null ? (
        <>
          <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" onClick={() => setIndex(null)}>
            <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" role="document" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">
                    {label} {index + 1} / {photos.length}
                  </h5>
                  <button type="button" className="btn-close" aria-label="닫기" onClick={() => setIndex(null)} />
                </div>
                <div className="modal-body text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/photos/${photos[index].id}`} alt={`${label} ${index + 1}`} className="adm-photo-big rounded" />
                </div>
                {many ? (
                  <div className="modal-footer justify-content-between">
                    <button type="button" className="btn" onClick={() => setIndex((index + photos.length - 1) % photos.length)}>
                      <i className="ti ti-chevron-left me-1" />
                      이전
                    </button>
                    <button type="button" className="btn" onClick={() => setIndex((index + 1) % photos.length)}>
                      다음
                      <i className="ti ti-chevron-right ms-1" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>
      ) : null}
    </div>
  );
}
