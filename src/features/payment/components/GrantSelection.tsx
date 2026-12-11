"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GrantForm, type GrantPlan } from "@/features/payment/components/GrantForm";

/**
 * 회원 목록의 일괄 지급. 목록의 체크박스로 회원을 고르고, 카드 위쪽에 고정된 [지급하기](GrantButton)로 지급 모달을 연다. 고른 회원이 없으면 버튼은 비활성이다.
 * Provider 가 선택 상태를 들고 있고, 체크박스(MemberCheck·SelectAllCheck)와 버튼은 서버가 그린 목록 안에 놓인다.
 * 행마다 있는 [지급](MemberGrantButton)은 체크박스 선택과 관계없이 그 회원 한 명에게만 지급하는 같은 모달을 연다(선택은 건드리지 않는다).
 */

/** 한 명에게 지급할 때 모달에 넘기는 회원 정보. 모달 위에 지금 가진 것(소개권·남은 소개·매칭권·선호 조건)을 보여 주고, picks·matchHeld 로 지급 뒤 합계를 미리 보여 준다. */
interface SingleTarget {
  id:        number;
  name:      string;
  planName:  string | null; // 지금 쓰는 소개권. null = 없음
  remaining: string;        // 남은 소개(formatRemaining: "3명"·"무제한")
  picks:     number;
  matchHeld: number;
}

/** 한 명 지급 모달 맨 위: 지금 가진 것. 모바일(375px)은 소개권 한 줄 전체, 매칭권·선호 조건은 반씩. 데스크톱은 세 칸 한 줄. */
function Holdings({ target }: { target: SingleTarget }) {
  const items = [
    { label: "소개권",    value: target.planName ?? "없음", note: target.planName === null ? null : `남은 소개 ${target.remaining}`, col: "col-12 col-sm-4" },
    { label: "보유 매칭권", value: `${target.matchHeld}장`, note: null, col: "col-6 col-sm-4" },
    { label: "선호 조건",  value: `${target.picks}개`,    note: null, col: "col-6 col-sm-4" },
  ];

  return (
    <div className="mb-3">
      <div className="text-secondary small fw-bold mb-1">지금 가진 것</div>
      <div className="row g-2">
        {items.map((item) => (
          <div key={item.label} className={item.col}>
            <div className="border rounded px-2 py-2 h-100 bg-light">
              <div className="text-secondary small">{item.label}</div>
              <div className="fw-bold text-break">{item.value}</div>
              {item.note !== null ? <div className="text-secondary small">{item.note}</div> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
interface Selection {
  selected: Set<number>;
  toggle:   (id: number) => void;
  setMany:  (ids: number[], on: boolean) => void;
  clear:    () => void;
  open:     () => void;
  openFor:  (target: SingleTarget) => void;
}

const SelectionContext = createContext<Selection | null>(null);

export function GrantSelectionProvider({ plans, children }: { plans: GrantPlan[]; children: ReactNode }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [open, setOpen]         = useState(false);
  const [single, setSingle]     = useState<SingleTarget | null>(null);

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
  const openIt  = useCallback(() => { setSingle(null); setOpen(true); }, []);
  const openFor = useCallback((target: SingleTarget) => { setSingle(target); setOpen(true); }, []);
  const value   = useMemo(() => ({ selected, toggle, setMany, clear, open: openIt, openFor }), [selected, toggle, setMany, clear, openIt, openFor]);
  const ids     = single === null ? [...selected] : [single.id];
  const close   = () => { setOpen(false); setSingle(null); };

  return (
    <SelectionContext.Provider value={value}>
      {children}
      {open && ids.length > 0 ? createPortal(
        <>
          <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label={single === null ? "일괄 지급" : `${single.name}님에게 지급`} onClick={close}>
            <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document" onClick={(e) => e.stopPropagation()}>
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">{single === null ? `${ids.length}명에게 지급` : `${single.name}님에게 지급`}</h5>
                  <button type="button" className="btn-close" aria-label="닫기" onClick={close} />
                </div>
                <div className="modal-body">
                  {single === null ? (
                    <GrantForm plans={plans} memberIds={ids} onDone={() => { close(); setSelected(new Set()); }} />
                  ) : (
                    <>
                      <Holdings target={single} />
                      <GrantForm key={single.id} plans={plans} memberIds={ids} picks={single.picks} matchHeld={single.matchHeld} onDone={close} />
                    </>
                  )}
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
    <label className={`d-flex flex-column align-items-center gap-1 m-0 ${disabled ? "" : "cursor-pointer"}`}>
      <span>{children}</span>
      {box}
    </label>
  );
}

/** 이 목록(현재 쪽)의 지급 가능한 회원 전체 선택. children(머리글 "No" 등)을 주면 그 글자 아래에 체크박스를 두고 한 라벨로 묶어, 글자를 눌러도 전체 선택된다. */
export function SelectAllCheck({ ids, children }: { ids: number[]; children?: ReactNode }) {
  const sel = useContext(SelectionContext);
  if (sel === null || ids.length === 0) {
    return children === undefined ? null : <span>{children}</span>;
  }

  const all = ids.every((id) => sel.selected.has(id));
  const box = <input type="checkbox" className="form-check-input m-0" checked={all} onChange={() => sel.setMany(ids, !all)} aria-label="이 쪽 전체 선택" />;

  return children === undefined ? box : (
    <label className="d-flex flex-column align-items-center gap-1 m-0 cursor-pointer" title="누르면 이 쪽 전체 선택">
      <span>{children}</span>
      {box}
    </label>
  );
}

/** 목록 위에 고정된 [지급하기]. 고른 회원이 있으면 몇 명인지 보이고, 없으면 비활성이다. */
export function GrantButton() {
  const sel = useContext(SelectionContext);
  if (sel === null) {
    return null;
  }

  const count = sel.selected.size;

  return (
    <div className="d-flex align-items-center gap-2 adm-grant-btn">
      <button type="button" className="btn btn-sm btn-primary text-nowrap" disabled={count === 0} onClick={sel.open} title={count === 0 ? "지급할 회원을 먼저 골라 주세요" : undefined}>
        <i className="ti ti-gift me-1" aria-hidden="true" />지급하기{count > 0 ? ` (${count}명)` : ""}
      </button>
    </div>
  );
}

/** 목록의 한 행에서 그 회원에게만 지급하는 버튼. 체크박스 선택은 그대로 둔다. 결제 관리 권한이 있을 때만 목록이 그린다. */
export function MemberGrantButton({ className = "", ...target }: SingleTarget & { className?: string }) {
  const sel = useContext(SelectionContext);
  if (sel === null) {
    return null;
  }

  return (
    <button type="button" className={`btn btn-outline-primary btn-sm text-nowrap w-100 ${className}`} onClick={() => sel.openFor(target)}>
      <i className="ti ti-gift me-1" aria-hidden="true" />지급
    </button>
  );
}
