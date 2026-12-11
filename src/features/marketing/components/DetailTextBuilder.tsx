"use client";

import { useState } from "react";
import { buildDetailText } from "@/features/marketing/domain/detail-text";
import { DETAIL_PLATFORMS, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";

/**
 * 글로만 올리는 플랫폼(문토)의 상세페이지 글. 이미지 다운로드 대신 글을 고친 뒤 [복사하기]로 붙여 넣는다(저장하지 않는다).
 * 문구의 원본은 buildDetailText. [기본 문구로]를 누르면 고친 내용을 버리고 다시 채운다.
 * 모바일: 버튼 두 개가 위 한 줄에 같은 폭으로 들어가고, 글 상자는 전체 폭.
 */
export function DetailTextBuilder({ platform, year, options }: { platform: DetailPlatform; year: number; options: DetailOption[] }) {
  const [text, setText]     = useState(() => buildDetailText({ platform, year, options }));
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const textOnly            = DETAIL_PLATFORMS[platform].format === "text";

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="card">
      <div className="card-body d-flex flex-column gap-3">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="badge bg-pink-lt">{DETAIL_PLATFORMS[platform].name} · {textOnly ? "글 상세페이지" : "이미지와 함께 올릴 글"}</span>
          <span className="text-secondary small">{textOnly ? `${DETAIL_PLATFORMS[platform].name}은 이미지를 올릴 수 없어 글로 붙여 넣어요.` : `${DETAIL_PLATFORMS[platform].name} 상세 편집기에 이미지 위·아래 글로 붙여 넣어요(HTML 은 안 돼요). 이미지 속 글자는 검색에 잡히지 않아 검색어·가격·환불을 글로도 적어요.`} 자유롭게 고친 뒤 복사하세요(저장되지 않아요).</span>
        </div>
        <div className="d-grid gap-2 d-sm-flex justify-content-sm-end" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setText(buildDetailText({ platform, year, options }))}>
            <i className="ti ti-refresh me-1" aria-hidden="true" />기본 문구로
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void copy()}>
            <i className={`ti ti-${copied ? "check" : "copy"} me-1`} aria-hidden="true" />{copied ? "복사됨" : "복사하기"}
          </button>
        </div>
        {failed ? <div className="text-danger small">복사하지 못했어요. 글 상자를 길게 눌러 전체 선택한 뒤 직접 복사해 주세요.</div> : null}
        <textarea className="form-control" rows={28} value={text} onChange={(e) => setText(e.target.value)} style={{ lineHeight: 1.75 }} aria-label={`${DETAIL_PLATFORMS[platform].name} 상세페이지 글`} />
        <div className="text-secondary small text-end">{text.length.toLocaleString("ko-KR")}자</div>
      </div>
    </div>
  );
}
