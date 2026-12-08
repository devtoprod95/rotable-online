"use client";

import { useEffect, useRef, useState } from "react";

/** 상세페이지 만들기 화면의 툴바 버튼(본 동작 + ▾ 메뉴). */

interface MenuItem {
  icon:    string;
  label:   string;
  onClick: () => void;
}

/**
 * 툴바 버튼. onMain 이 있으면 [본 동작 | ▾] 로 나뉘고, 없으면 버튼 전체가 ▾ 메뉴를 연다.
 * Tabler JS 를 쓰지 않아 메뉴는 직접 열고 닫는다(바깥을 누르거나 Esc 로 닫힘).
 */
export function MenuButton({ label, icon, tone, disabled, onMain, items }: { label: string; icon: string; tone: string; disabled: boolean; onMain?: () => void; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const boxRef          = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (e: Event) => (e instanceof KeyboardEvent ? e.key === "Escape" : !boxRef.current?.contains(e.target as Node)) && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);

    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const content = <><i className={`ti ti-${icon} me-1`} aria-hidden="true" />{label}</>;

  return (
    <div ref={boxRef} className="btn-group adm-detail-menu">
      {onMain ? (
        <>
          <button type="button" className={`btn ${tone}`} disabled={disabled} onClick={onMain}>{content}</button>
          <button type="button" className={`btn ${tone} dropdown-toggle dropdown-toggle-split flex-grow-0`} disabled={disabled} aria-expanded={open} aria-label={`${label} 더 보기`} onClick={() => setOpen((v) => !v)} />
        </>
      ) : (
        <button type="button" className={`btn ${tone} dropdown-toggle`} disabled={disabled} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{content}</button>
      )}
      {open ? (
        <div className="dropdown-menu dropdown-menu-end show adm-detail-menu-list">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              className="dropdown-item"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
            >
              <i className={`ti ti-${item.icon} me-2`} aria-hidden="true" />{item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
