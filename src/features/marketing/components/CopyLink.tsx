"use client";

import { useState } from "react";

/** 클립보드로 복사한다. 권한이 없으면(http 등) 임시 입력칸으로 한 번 더 시도하고, 그래도 안 되면 false. */
async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);

    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();

    return ok;
  }
}

/**
 * 안내 링크 한 줄: 주소(눌러서 전체 선택 가능) + 복사 버튼.
 * 모바일(375px): 주소가 위 전체 폭, 복사 버튼이 아래 전체 폭(44px). 넓은 화면은 한 줄(input-group).
 */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (await copyText(url)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  }

  return (
    <div className="d-grid d-sm-flex gap-2">
      <input type="text" readOnly className="form-control flex-sm-fill" value={url} onFocus={(e) => e.currentTarget.select()} aria-label="안내 링크" />
      <button type="button" className={"btn " + (copied ? "btn-success" : "btn-primary")} onClick={copy} style={{ minHeight: "2.75rem" }}>
        <i className={`ti ti-${copied ? "check" : "copy"} me-1`} aria-hidden="true" />
        {copied ? "복사됨" : "링크 복사"}
      </button>
    </div>
  );
}
