"use client";

import { useRef, useState } from "react";
import { resizeImage } from "@/lib/resize-image";

export interface PickedPhoto {
  blob: Blob;
  url:  string;
}

/** 사진을 고르면 브라우저에서 줄인 뒤 목록에 추가한다. 최대 max 장. */
export function PhotoPicker({
  photos,
  max,
  onChange,
}: {
  photos:   PickedPhoto[];
  max:      number;
  onChange: (photos: PickedPhoto[]) => void;
}) {
  const inputRef            = useRef<HTMLInputElement>(null);
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) {
      return;
    }

    setBusy(true);
    setNotice(null);

    const next = [...photos];
    for (const file of Array.from(files)) {
      if (next.length >= max) {
        setNotice(`최대 ${max}장까지 올릴 수 있어요.`);
        break;
      }

      try {
        const blob = await resizeImage(file);
        next.push({ blob, url: URL.createObjectURL(blob) });
      } catch {
        setNotice("이 사진은 읽을 수 없어요. JPG 또는 PNG 사진을 올려 주세요.");
      }
    }

    onChange(next);
    setBusy(false);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  function remove(index: number) {
    URL.revokeObjectURL(photos[index].url);
    onChange(photos.filter((_, i) => i !== index));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <div key={photo.url} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-brand-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={`선택한 사진 ${index + 1}`} className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => remove(index)}
              aria-label={`사진 ${index + 1} 삭제`}
              className="absolute right-1 top-1 h-7 w-7 rounded-full bg-black/60 text-white"
            >
              ×
            </button>
          </div>
        ))}
        {photos.length < max ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="flex aspect-[3/4] items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 text-3xl text-brand-400 disabled:opacity-50"
          >
            {busy ? "…" : "+"}
          </button>
        ) : null}
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      {notice ? <p className="text-xs text-amber-600">{notice}</p> : null}
    </div>
  );
}
