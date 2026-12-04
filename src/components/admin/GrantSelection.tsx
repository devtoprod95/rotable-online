"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GrantForm, type GrantPlan } from "@/components/admin/GrantForm";

/**
 * 회원 목록의 일괄 지급. 목록의 체크박스로 회원을 고르고, 카드 위쪽에 고정된 [지급하기](GrantButton)로 지급 모달을 연다. 고른 회원이 없으면 버튼은 비활성이다.
 * Provider 가 선택 상태를 들고 있고, 체크박스(MemberCheck·SelectAllCheck)와 버튼은 서버가 그린 목록 안에 놓인다.
 */
interface Selection {
  selected: Set<number>;
  toggle:   (id: number) => void;
  setMany:  (ids: number[], on: boolean) => void;
  clear:    () => void;
  open:     () => void;
}

const SelectionContext = createContext<Selection | null>(null);

export function GrantSelectionProvider({ plans, children }: { plans: GrantPlan[]; children: ReactNode }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [open, setOpen]         = useState(false);

  const toggle  = useCallback((id: number) => setSelected((prev) => {
    const next = new Set(prev);

    if (!next.delete(id)) {
      next.add(id);
    }

    return next;
  }), []);
  const setMany = useCallback((ids: number[], on: boolean) => setSelected((prev) => {
    const next = new Set(prev);

    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));

    return next;
  }), []);
  const clear   = useCallback(() => setSelected(new Set()), []);
  const openIt  = useCallback(() => setOpen(true), []);
  const value   = useMemo(() => ({ selected, toggle, setMany, clear, open: openIt }), [selected, toggle, setMany, clear, openIt]);
  const ids     = [...selected];

  return (
    <SelectionContext.Provider value={value}>
      {children}
      {open && ids.length > 0 ? createPortal(
        <>
          <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label="일괄 지급" onClick={() => setOpen(false)}>
            <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">{ids.length}명에게 지급</h5>
                  <button type="button" className="btn-close" aria-label="닫기" onClick={() => setOpen(false)} />
                </div>
                <div className="modal-body">
                  <GrantForm plans={plans} memberIds={ids} onDone={() => { setOpen(false); setSelected(new Set()); }} />
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>,
        document.body,
      ) : null}
    </SelectionContext.Provider>
  );
}

/** 지금 고른 회원 번호와 선택 해제. 일괄 승인 같은 다른 일괄 작업이 같은 선택을 쓴다. */
export function useSelectedIds(): { ids: number[]; clear: () => void } | null {
  const sel = useContext(SelectionContext);

  return sel === null ? null : { ids: [...sel.selected], clear: sel.clear };
}

/** 회원 한 명 선택. 승인 완료가 아니면(지급할 수 없으면) 비활성이다. children(번호 등)을 주면 번호 아래에 체크박스를 두고 한 라벨로 묶어 번호를 눌러도 선택된다. */
export function MemberCheck({ id, name, disabled = false, children }: { id: number; name: string; disabled?: boolean; children?: ReactNode }) {
  const sel = useContext(SelectionContext);
  if (sel === null) {
    return children === undefined ? null : <span>{children}</span>;
  }

  const box = <input type="checkbox" className="form-check-input m-0 flex-none" checked={sel.selected.has(id)} disabled={disabled} onChange={() => sel.toggle(id)} aria-label={`${name} 선택`} onClick={(e) => e.stopPropagation()} />;

  return children === undefined ? box : (
    <label className={`d-flex flex-column align-items-start gap-1 m-0 ${disabled ? "" : "cursor-pointer"}`}>
      <span>{children}</span>
      {box}
    </label>
  );
}

/** 이 목록(현재 쪽)의 지급 가능한 회원 전체 선택. */
export function SelectAllCheck({ ids }: { ids: number[] }) {
  const sel = useContext(SelectionContext);
  if (sel === null || ids.length === 0) {
    return null;
  }

  const all = ids.every((id) => sel.selected.has(id));

  return <input type="checkbox" className="form-check-input m-0" checked={all} onChange={() => sel.setMany(ids, !all)} aria-label="이 쪽 전체 선택" />;
}

/** 목록 위에 고정된 [지급하기]. 고른 회원이 있으면 몇 명인지 보이고, 없으면 비활성이다. */
export function GrantButton() {
  const sel = useContext(SelectionContext);
  if (sel === null) {
    return null;
  }

  const count = sel.selected.size;

  return (
    <div className="d-flex align-items-center gap-2">
      {count > 0 ? <button type="button" className="btn btn-sm btn-link text-secondary" onClick={sel.clear}>선택 해제</button> : null}
      <button type="button" className="btn btn-sm btn-primary text-nowrap" disabled={count === 0} onClick={sel.open} title={count === 0 ? "지급할 회원을 먼저 골라 주세요" : undefined}>
        <i className="ti ti-gift me-1" aria-hidden="true" />지급하기{count > 0 ? ` (${count}명)` : ""}
      </button>
    </div>
  );
}
