"use client";

import { useRef, useState } from "react";
import { resizeImage } from "@/shared/lib/resize-image";

export interface PickedPhoto {
  blob: Blob;
  url:  string;
  id?:  number; // 이미 저장된 사진이면 그 id. 없으면 방금 고른 새 사진
}

/**
 * 사진을 고르면 브라우저에서 줄인 뒤 목록에 추가한다. 최대 max 장.
 * 순서는 끌어다 놓기(드래그 앤 드롭)로 바꿀 수 있고, 터치 화면을 위해 사진 아래 ◀ ▶ 버튼도 둔다.
 * 첫 번째 사진이 대표 사진(헤더 아바타·소개 첫 사진)이다. 올리는 순서가 저장 순서다.
 */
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
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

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

  /** from 번째 사진을 to 번째 자리로 옮긴다. */
  function move(from: number, to: number) {
    if (from === to || to < 0 || to >= photos.length) {
      return;
    }

    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  function remove(index: number) {
    URL.revokeObjectURL(photos[index].url);
    onChange(photos.filter((_, i) => i !== index));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <div
            key={photo.url}
            draggable
            onDragStart={() => setDragFrom(index)}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(index);
            }}
            onDragLeave={() => setDragOver((v) => (v === index ? null : v))}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null) {
                move(dragFrom, index);
              }
              setDragFrom(null);
              setDragOver(null);
            }}
            onDragEnd={() => {
              setDragFrom(null);
              setDragOver(null);
            }}
            className={
              "relative aspect-[3/4] cursor-grab overflow-hidden rounded-2xl bg-brand-50 transition " +
              (dragFrom === index ? "opacity-40 " : "") +
              (dragOver === index && dragFrom !== index ? "ring-4 ring-brand-400" : "")
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={`선택한 사진 ${index + 1}`} draggable={false} className="h-full w-full object-cover" />
            <span className="absolute left-1 top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-black/60 px-1.5 text-xs font-bold text-white">
              {index === 0 ? "대표" : index + 1}
            </span>
            <button
              type="button"
              onClick={() => remove(index)}
              aria-label={`사진 ${index + 1} 삭제`}
              className="absolute right-1 top-1 h-7 w-7 rounded-full bg-black/60 text-white"
            >
              ×
            </button>
            {photos.length > 1 ? (
              <div className="absolute inset-x-1 bottom-1 flex justify-between">
                <button
                  type="button"
                  onClick={() => move(index, index - 1)}
                  disabled={index === 0}
                  aria-label={`사진 ${index + 1} 앞으로`}
                  className="h-7 w-7 rounded-full bg-black/60 text-white disabled:opacity-30"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={() => move(index, index + 1)}
                  disabled={index === photos.length - 1}
                  aria-label={`사진 ${index + 1} 뒤로`}
                  className="h-7 w-7 rounded-full bg-black/60 text-white disabled:opacity-30"
                >
                  ▶
                </button>
              </div>
            ) : null}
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
      {photos.length > 1 ? <p className="text-xs text-zinc-500">사진을 끌어서 순서를 바꿀 수 있어요. (휴대폰에서는 ◀ ▶) 첫 번째 사진이 대표 사진이에요.</p> : null}
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      {notice ? <p className="text-xs text-amber-600">{notice}</p> : null}
    </div>
  );
}
