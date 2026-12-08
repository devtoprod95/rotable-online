"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/shared/lib/copy-text";

const TOAST_MS = 1800;

/** 관리자 회원 목록(PC 표·모바일 카드)과 상세 보기 모달의 휴대폰 번호. 누르면 번호를 복사하고 옆에 "복사됨"을 잠깐 보여 준다. large 는 모달 머리처럼 크게 보일 때. */
export function AdminPhoneCopy({ phone, large = false }: { phone: string; large?: boolean }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), TOAST_MS);

    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <button
      type="button"
      className={"btn btn-link p-0 align-baseline text-decoration-none adm-phone-copy" + (large ? " text-reset fw-bold fs-3 lh-sm" : " btn-sm text-secondary")}
      title="번호 복사"
      onClick={(event) => {
        event.stopPropagation(); // 누를 수 있는 행·카드 안에서도 복사만 하고 이동하지 않는다
        void copyText(phone).catch(() => undefined).then(() => setCopied(true));
      }}
    >
      {phone}
      <i className={`ti ti-copy text-secondary ${large ? "ms-2 fs-4" : "ms-1"}`} aria-hidden="true" />
      {copied ? <span role="status" className="badge bg-green-lt ms-1">복사됨</span> : null}
    </button>
  );
}
