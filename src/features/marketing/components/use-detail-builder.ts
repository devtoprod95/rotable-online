"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { DETAIL_WIDTH, type DetailPlatform } from "@/features/marketing/domain/detail-page";

/** 상세페이지 만들기(DetailPageBuilder)의 상태 묶음. 화면 컴포넌트는 편집·저장·다운로드 흐름만 다루고, 측정·목록 상태는 여기서 맡는다. */

export interface SaveSummary {
  id:        number;
  platform:  DetailPlatform;
  title:     string;
  adminName: string | null;
  updatedAt: string;
}

export type SaveSort = "recent" | "title";

export const SAVE_SORTS: { value: SaveSort; label: string }[] = [
  { value: "recent", label: "최근 저장순" },
  { value: "title",  label: "이름순" },
];

const FAIL = "요청을 처리하지 못했어요.";

/**
 * 미리보기 축소: 카드 폭에 맞춘 축소 비율(fit, 1 = 원래 크기)과 그림 높이(previewHeight).
 * 카드 폭·그림 높이가 바뀔 때마다 다시 잰다(transform 은 offsetHeight 에 영향을 주지 않는다).
 */
export function usePreviewFit() {
  const frameRef                         = useRef<HTMLDivElement>(null);
  const previewRef                       = useRef<HTMLDivElement>(null);
  const [fit, setFit]                    = useState(1);
  const [previewHeight, setPreviewHeight] = useState(0);

  useEffect(() => {
    const frame   = frameRef.current;
    const preview = previewRef.current;
    if (frame === null || preview === null) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (frame.clientWidth > 0) {
        setFit(Math.min(1, frame.clientWidth / DETAIL_WIDTH));
      }
      setPreviewHeight(preview.offsetHeight);
    });
    observer.observe(frame);
    observer.observe(preview);

    return () => observer.disconnect();
  }, []);

  return { frameRef, previewRef, fit, previewHeight };
}

/**
 * 저장 목록 모달: 열기(목록 불러오기), 정렬, 삭제 확인.
 * setBusy·onError 는 화면의 진행 표시·오류 모달을 같이 쓴다. onRemoved 는 지운 저장본이 지금 편집 중이면 화면이 처리한다.
 */
export function useSaveList({ setBusy, onError, onRemoved }: { setBusy: (label: string) => void; onError: (message: string) => void; onRemoved: (id: number) => void }) {
  const [saves, setSaves]       = useState<SaveSummary[] | null>(null); // null = 저장 목록 닫힘
  const [sort, setSort]         = useState<SaveSort>("recent");
  const [removing, setRemoving] = useState<SaveSummary | null>(null);

  // close 는 화면의 loadSave(useCallback) 가 의존하므로 매번 같은 함수여야 한다(바뀌면 주소의 저장본을 다시 불러온다).
  const close  = useCallback(() => setSaves(null), []);
  const sorted = [...(saves ?? [])].sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title, "ko") : b.updatedAt.localeCompare(a.updatedAt)));

  async function open() {
    setBusy("목록을 불러오는 중…");
    try {
      const res = await adminRequest<SaveSummary[]>("/api/admin/detail-pages", { fallback: FAIL });
      if (res.ok) {
        setSaves(res.data ?? []);
      } else {
        onError(res.message);
      }
    } finally {
      setBusy("");
    }
  }

  async function remove(target: SaveSummary) {
    setBusy("삭제하는 중…");
    try {
      const res = await adminRequest<null>(`/api/admin/detail-pages/${target.id}`, { method: "DELETE", fallback: FAIL });
      if (!res.ok) {
        onError(res.message);

        return;
      }
      setSaves((list) => list?.filter((s) => s.id !== target.id) ?? null);
      onRemoved(target.id);
    } finally {
      setRemoving(null);
      setBusy("");
    }
  }

  return { saves, sorted, sort, setSort, removing, setRemoving, open, remove, close };
}
