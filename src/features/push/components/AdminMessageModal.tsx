"use client";

import { createPortal } from "react-dom";
import { AdminMessageForm, type Recipient } from "@/features/push/components/AdminMessageForm";

/**
 * 운영진 알림 쓰기 모달. 받는 회원은 정해져 있고(회원 상세·회원 목록에서 고른 회원), 제목·내용·이동 화면만 정해 보낸다.
 * 보내기에 성공하고 안내 창을 닫으면 onSent 후 닫힌다. 모바일(375px)에서는 화면 폭에 맞춰 위아래로 스크롤된다.
 */
export function AdminMessageModal({ recipients, onClose, onSent }: { recipients: Recipient[]; onClose: () => void; onSent?: () => void }) {
  return createPortal(
    <>
      <div className="modal modal-blur fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-label="알림 보내기" onClick={onClose}>
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document" onClick={(e) => e.stopPropagation()}>
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                <i className="ti ti-send me-1" aria-hidden="true" />
                {recipients.length === 1 ? `${recipients[0].name}님에게 알림 보내기` : `${recipients.length}명에게 알림 보내기`}
              </h5>
              <button type="button" className="btn-close" aria-label="닫기" onClick={onClose} />
            </div>
            <div className="modal-body">
              <AdminMessageForm
                initial={recipients}
                fixed
                onSent={() => {
                  onSent?.();
                  onClose();
                }}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show" />
    </>,
    document.body,
  );
}
