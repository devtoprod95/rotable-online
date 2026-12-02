"use client";

import { useEffect, useState } from "react";
import type { PickedPhoto } from "@/components/PhotoPicker";

/**
 * 얼굴·스타일 사진 목록 상태. initialIds 를 주면 기존 사진을 /api/photos/[id] 로 불러와 목록에 채운다(불러오는 동안 loading).
 * 목록은 제출할 때 파일로 다시 담긴다. 가입, 다시 등록, 내 정보의 사진 수정이 같이 쓴다.
 */
export function usePhotoLists(initialIds?: { face: number[]; style: number[] }) {
  const [face, setFace]         = useState<PickedPhoto[]>([]);
  const [style, setStyle]       = useState<PickedPhoto[]>([]);
  const [loading, setLoading]   = useState((initialIds?.face.length ?? 0) + (initialIds?.style.length ?? 0) > 0);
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

      const blob = await res.blob();

      return { blob, url: URL.createObjectURL(blob) };
    };

    (async () => {
      try {
        const faces  = await Promise.all(initialIds.face.map(load));
        const styles = await Promise.all(initialIds.style.map(load));
        if (!cancelled) {
          setFace(faces);
          setStyle(styles);
        }
      } catch {
        if (!cancelled) {
          setFailed(true);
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

  return { face, setFace, style, setStyle, loading, loadFailed };
}
