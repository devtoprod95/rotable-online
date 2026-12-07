"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/shared/lib/copy-text";

const TOAST_MS = 1800;

/** 관리자 회원 목록(모바일 카드)의 휴대폰 번호. 누르면 번호를 복사하고 옆에 "복사됨"을 잠깐 보여 준다. */
export function AdminPhoneCopy({ phone }: { phone: string }) {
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
      className="btn btn-link btn-sm p-0 text-secondary text-decoration-underline align-baseline"
      title="번호 복사"
      onClick={() => void copyText(phone).catch(() => undefined).then(() => setCopied(true))}
    >
      {phone}
      {copied ? <span role="status" className="badge bg-green-lt ms-1">복사됨</span> : null}
    </button>
  );
}
