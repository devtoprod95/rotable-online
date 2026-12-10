"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * 관리자용 알림·확인 모달(Tabler/Bootstrap 모양). 브라우저 alert()/confirm() 대신 항상 이것을 쓴다.
 * Tabler 의 JS 를 쓰지 않고 클래스만 써서 직접 열고 닫는다.
 * document.body 에 그린다(포털). 표 칸·버튼 칸 안에서 열어도 그 자리의 정렬·폭 스타일을 물려받지 않는다.
 * 포털이어도 React 이벤트는 부모 컴포넌트를 거쳐 올라가므로, 행 클릭을 막는 기존 stopPropagation 은 그대로 동작한다.
 */
function Frame({
  title,
  message,
  tone,
  wide = false,
  onClose,
  children,
}: {
  title:    string;
  message?: ReactNode;
  tone:     "danger" | "primary" | "success";
  wide?:    boolean | "xl"; // xl = 표가 들어가는 큰 창(폭 1200px 미만은 전체 화면. 그 안의 화면 폭 규칙이 창 폭과 맞게)
  onClose:  () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialog.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <>
      <div ref={dialog} className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
        <div className={`modal-dialog modal-dialog-centered ${wide === "xl" ? "modal-xl modal-dialog-scrollable modal-fullscreen-xl-down" : wide ? "modal-lg modal-dialog-scrollable" : "modal-sm"}`} role="document" onClick={(e) => e.stopPropagation()}>
          <div className="modal-content">
            <div className={`modal-status bg-${tone}`} />
            <div className="modal-body text-center py-4">
              <h3>{title}</h3>
              {message ? <div className="text-secondary">{message}</div> : null}
            </div>
            <div className="modal-footer">
              <div className="w-100">
                <div className="row">{children}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" />
    </>,
    document.body,
  );
}

export function AdminDialog({ title, children, onClose, xl = false }: { title: string; children: ReactNode; onClose: () => void; xl?: boolean }) {
  return (
    <Frame title={title} message={children} tone="primary" wide={xl ? "xl" : true} onClose={onClose}>
      <div className="col">
        <button type="button" className="btn w-100" onClick={onClose}>닫기</button>
      </div>
    </Frame>
  );
}

export function AdminAlert({
  open,
  title,
  message,
  tone = "danger",
  onClose,
}: {
  open:     boolean;
  tone?:    "danger" | "success";
  title:    string;
  message?: ReactNode;
  onClose:  () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <Frame title={title} message={message} tone={tone} onClose={onClose}>
      <div className="col">
        <button type="button" className="btn btn-primary w-100" onClick={onClose}>
          확인
        </button>
      </div>
    </Frame>
  );
}

export function AdminConfirm({
  open,
  title,
  message,
  confirmText = "확인",
  danger      = false,
  busy        = false,
  onConfirm,
  onClose,
}: {
  open:         boolean;
  title:        string;
  message?:     ReactNode;
  confirmText?: string;
  danger?:      boolean;
  busy?:        boolean;
  onConfirm:    () => void;
  onClose:      () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <Frame title={title} message={message} tone={danger ? "danger" : "primary"} onClose={onClose}>
      <div className="col">
        <button type="button" className="btn w-100" onClick={onClose}>
          취소
        </button>
      </div>
      <div className="col">
        <button type="button" className={`btn w-100 ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm} disabled={busy}>
          {confirmText}
        </button>
      </div>
    </Frame>
  );
}
