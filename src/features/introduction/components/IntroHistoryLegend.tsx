"use client";

import { useState } from "react";
import { AdminDialog } from "@/shared/components/admin/AdminModal";

/** 소개 이력 표의 용어 설명. 목록 제목(총 N건) 옆의 작은 버튼을 누르면 짧은 설명 창이 뜬다. 소개 이력·회원별 이력이 같이 쓴다. */
const TERMS = [
  ["한 줄",        "받은 회원 → 상대, 한 방향의 기록"],
  ["답",           "답 대기 · 매칭 희망 · 패스"],
  ["상대의 답",    "반대 방향(상대 → 받은 회원) 기록의 답. 없으면 ‘기록 없음’"],
  ["결과",         "매칭 성사(둘 다 매칭 희망) · 매칭권 상태 · 반환(소개 수 돌려줌)"],
  ["운영진 소개",  "운영진이 소개한 기록. 소개 수 1 사용"],
  ["매칭 희망에 답함", "나를 선택한 분에서 답해 생긴 기록. 소개 수 안 씀"],
] as const;

/** className: 버튼 모양. 기본은 목록 제목 옆 작은 글자 버튼. */
export function IntroHistoryLegend({ className = "btn btn-sm btn-ghost-primary ms-2 px-2 py-0 align-baseline" }: { className?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <i className="ti ti-help-circle me-1" aria-hidden="true" />표 읽는 법
      </button>
      {open ? (
        <AdminDialog title="표 읽는 법" onClose={() => setOpen(false)}>
          <dl className="adm-legend-list text-start mb-0">
            {TERMS.map(([term, text]) => (
              <div key={term} className="contents">
                <dt>{term}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </AdminDialog>
      ) : null}
    </>
  );
}
