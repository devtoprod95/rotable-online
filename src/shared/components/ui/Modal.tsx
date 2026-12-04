"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/shared/lib/use-body-scroll-lock";

/**
 * 서비스 공통 모달. 브라우저 기본 alert()/confirm() 대신 항상 이것을 쓴다. (규칙: docs/design/concept.md "알림·확인은 모달")
 * 모양은 rotable ConfirmModal 과 같다: 어두운 배경, 둥근 흰 카드, 동그란 이모지, 제목, 본문, 알약 버튼.
 * body 로 포탈해서 헤더처럼 backdrop-filter 가 걸린 영역 안에서 열어도 화면 전체 기준으로 뜬다.
 */
function ModalFrame({
  title,
  message,
  icon,
  onClose,
  children,
}: {
  title:    string;
  message?: ReactNode;
  icon:     string;
  onClose:  () => void;
  children: ReactNode;
}) {
  useBodyScrollLock(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* 내용이 길면 카드가 화면 높이를 넘지 않고 본문만 스크롤된다. 버튼은 항상 아래에 보인다. */}
      <div
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-sm flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-y-auto overscroll-contain px-7 pt-8 pb-2 text-center">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand-50 text-3xl" aria-hidden="true">
            {icon}
          </div>
          <h2 className="text-xl font-extrabold text-zinc-900">{title}</h2>
          {message ? <p className="w-full text-base leading-relaxed whitespace-pre-line text-zinc-600">{message}</p> : null}
        </div>
        <div className="flex shrink-0 gap-2 border-t border-zinc-100 px-7 pt-4 pb-7">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

const cancelButtonClass  = "w-full rounded-full bg-zinc-100 py-3 text-base font-bold text-zinc-600 transition hover:bg-zinc-200";
const confirmButtonClass = "w-full rounded-full bg-brand-500 py-3 text-base font-bold text-white transition hover:bg-brand-600 disabled:opacity-50";

/** 확인/취소 모달. confirm() 대신 쓴다. */
export function ConfirmModal({
  open,
  title,
  message,
  icon        = "❓",
  confirmText = "확인",
  cancelText  = "취소",
  busy        = false,
  onConfirm,
  onClose,
}: {
  open:         boolean;
  title:        string;
  message?:     ReactNode;
  icon?:        string;
  confirmText?: string;
  cancelText?:  string;
  busy?:        boolean;
  onConfirm:    () => void;
  onClose:      () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <ModalFrame title={title} message={message} icon={icon} onClose={onClose}>
      <button type="button" onClick={onClose} className={cancelButtonClass}>
        {cancelText}
      </button>
      <button type="button" onClick={onConfirm} disabled={busy} className={confirmButtonClass}>
        {confirmText}
      </button>
    </ModalFrame>
  );
}

/** 안내 모달(버튼 하나). alert() 대신 쓴다. */
export function AlertModal({
  open,
  title,
  message,
  icon        = "⚠️",
  confirmText = "확인",
  onClose,
}: {
  open:         boolean;
  title:        string;
  message?:     ReactNode;
  icon?:        string;
  confirmText?: string;
  onClose:      () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <ModalFrame title={title} message={message} icon={icon} onClose={onClose}>
      <button type="button" onClick={onClose} className={confirmButtonClass}>
        {confirmText}
      </button>
    </ModalFrame>
  );
}


/** 처리 중 표시. 화면 정중앙에 스피너와 문구를 띄우고 뒤쪽 조작을 막는다. 닫기 동작은 없다(처리가 끝나면 open 을 끈다). */
export function LoadingOverlay({ open, message = "처리 중입니다…" }: { open: boolean; message?: string }) {
  if (!open) return null;

  return <LoadingFrame message={message} />;
}

function LoadingFrame({ message }: { message: string }) {
  useBodyScrollLock(true);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" role="alertdialog" aria-modal="true" aria-live="assertive" aria-label={message}>
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-3xl bg-white px-7 py-8 text-center shadow-2xl">
        <div className="size-12 animate-spin rounded-full border-4 border-brand-100 border-t-brand-500" aria-hidden="true" />
        <p className="text-base font-bold text-zinc-800">{message}</p>
        <p className="-mt-2 text-sm text-zinc-500">잠시만 기다려 주세요.</p>
      </div>
    </div>,
    document.body,
  );
}
