"use client";

import { useSyncExternalStore } from "react";
import { progressSnapshot, subscribeProgress } from "@/features/admin/lib/admin-fetch";

/** 관리자 공통 진행 표시. 요청이 있으면 위쪽 막대, 데이터를 바꾸는 요청이면 화면 전체 "처리 중" 덮개. */
export function AdminProgress() {
  const [pending, mutating] = useSyncExternalStore(subscribeProgress, progressSnapshot, () => "0:0")
    .split(":")
    .map(Number);

  return (
    <>
      {pending > 0 ? (
        <div className="progress progress-sm adm-progress-bar" role="progressbar" aria-label="처리 중">
          <div className="progress-bar progress-bar-indeterminate" />
        </div>
      ) : null}
      {mutating > 0 ? (
        <div className="adm-busy" role="status" aria-live="polite">
          <div className="adm-busy-box">
            <span className="spinner-border text-primary" aria-hidden="true" />
            <span className="fw-bold">처리 중이에요…</span>
          </div>
        </div>
      ) : null}
    </>
  );
}
