"use client";

import { useState } from "react";

export interface TocItem {
  id:    string;
  title: string;
  icon?: string;
}

/**
 * 모바일 목차. 위쪽에 붙은 [목차 ▾] 한 줄만 두고, 누르면 아래로 2열 목록이 펼쳐진다. 항목을 누르면 그 절로 이동하고 닫힌다.
 * 가로 스크롤 없이 화면 폭 안에서 모든 항목이 보인다. 운영 정책 안내·구조 안내가 같이 쓴다(PC 는 각 페이지의 오른쪽 고정 목차).
 */
export function MobileToc({ items }: { items: readonly TocItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <nav className="adm-mobile-toc d-lg-none" aria-label="목차">
      <button type="button" className="btn w-100 justify-content-between" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span><i className="ti ti-list me-1" aria-hidden="true" />목차</span>
        <i className={`ti ti-chevron-${open ? "up" : "down"}`} aria-hidden="true" />
      </button>
      {open ? (
        <div className="adm-mobile-toc-list card">
          {items.map((item) => (
            <a key={item.id} href={`#${item.id}`} className="adm-mobile-toc-item" onClick={() => setOpen(false)}>
              {item.icon ? <i className={`ti ti-${item.icon} me-1`} aria-hidden="true" /> : null}
              {item.title}
            </a>
          ))}
        </div>
      ) : null}
    </nav>
  );
}
