"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/shared/lib/copy-text";

const COPIED_MS = 1500;

/**
 * 안내 문서의 코드 블록. 오른쪽 위 [복사] 로 코드 전체를 복사한다.
 * 길면 가로로 스크롤한다(모바일에서도 줄을 꺾지 않아 코드 모양이 그대로 보인다).
 */
export function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS);

    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <div className="adm-code-wrap">
      <button type="button" className="btn btn-sm adm-code-copy" onClick={() => void copyText(code).then(() => setCopied(true)).catch(() => undefined)} aria-label="코드 복사">
        <i className={`ti ti-${copied ? "check" : "copy"} me-1`} aria-hidden="true" />{copied ? "복사됨" : "복사"}
      </button>
      <pre className="adm-code"><code>{code}</code></pre>
    </div>
  );
}
