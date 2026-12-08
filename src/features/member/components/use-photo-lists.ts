"use client";

import { useEffect, useState } from "react";
import type { PickedPhoto } from "@/features/member/components/PhotoPicker";
import { LIMITS } from "@/features/member/domain/member-options";
import { resizeImage } from "@/shared/lib/resize-image";

/** 기존 사진 id 목록. id·job(신분증·직업 증명)은 다시 등록할 때만 넘긴다. */
export interface InitialPhotoIds {
  face:  number[];
  style: number[];
  id?:   number[];
  job?:  number[];
}

/**
 * 얼굴·스타일(+ 신분증·직업 증명) 사진 목록 상태. initialIds 를 주면 기존 사진을 /api/photos/[id] 로 불러와 목록에 채운다(불러오는 동안 loading).
 * 목록은 제출할 때 파일로 다시 담긴다. 가입, 다시 등록, 내 정보의 사진 수정이 같이 쓴다.
 * onLoadFailed 는 기존 사진을 불러오지 못했을 때 한 번 부른다(화면이 안내 모달을 띄운다).
 */
export function usePhotoLists(initialIds?: InitialPhotoIds, onLoadFailed?: () => void) {
  const [face, setFace]         = useState<PickedPhoto[]>([]);
  const [style, setStyle]       = useState<PickedPhoto[]>([]);
  const [idCard, setIdCard]     = useState<PickedPhoto[]>([]);
  const [job, setJob]           = useState<PickedPhoto[]>([]);
  const [loading, setLoading]   = useState(
    (initialIds?.face.length ?? 0) + (initialIds?.style.length ?? 0) + (initialIds?.id?.length ?? 0) + (initialIds?.job?.length ?? 0) > 0,
  );
  const [loadFailed, setFailed] = useState(false);

  useEffect(() => {
    if (!initialIds || !loading) {
      return;
    }

    let cancelled = false;
    const load    = async (id: number): Promise<PickedPhoto> => {
      const res = await fetch(`/api/photos/${id}`);
      if (!res.ok) {
        throw new Error("photo");
      }

      const raw  = await res.blob();
      const blob = raw.size > LIMITS.PHOTO_MAX_BYTES ? await resizeImage(raw) : raw; // 예전에 1MB 넘게 저장된 사진은 다시 보낼 때 줄인다

      return { blob, url: URL.createObjectURL(blob), id };
    };

    (async () => {
      try {
        const faces  = await Promise.all(initialIds.face.map(load));
        const styles = await Promise.all(initialIds.style.map(load));
        const ids    = await Promise.all((initialIds.id ?? []).map(load));
        const jobs   = await Promise.all((initialIds.job ?? []).map(load));
        if (!cancelled) {
          setFace(faces);
          setStyle(styles);
          setIdCard(ids);
          setJob(jobs);
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
          onLoadFailed?.();
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // 처음 한 번만 불러온다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { face, setFace, style, setStyle, idCard, setIdCard, job, setJob, loading, loadFailed };
}
