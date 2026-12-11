"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { ADMIN_PUSH_READ_API, PUSH_KEEP_DAYS, type PushNotificationView } from "@/features/push/domain/push-inbox";
import { setAppBadge } from "@/features/push/lib/push-client";
import { formatDateTime } from "@/shared/lib/format-date";

/**
 * 받은 알림 목록(관리자 본인 것). 알림을 누르면 읽음 처리하고 그 화면으로 이동한다. [모두 읽음]은 모두 읽음으로 바꾸고 앱 아이콘 숫자 뱃지를 지운다.
 * 모바일(375px): 카드 머리에 안 읽은 수, 그 아래 [모두 읽음] 버튼, 목록은 전체 폭 한 줄씩(제목·내용·시각).
 */
export function AdminPushList({ items }: { items: PushNotificationView[] }) {
  const router            = useRouter();
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unread            = items.filter((item) => !item.read).length;

  async function read(body: { id: number } | { all: true }): Promise<boolean> {
    const res = await adminRequest<{ unread: number }>(ADMIN_PUSH_READ_API, { method: "POST", json: body });
    if (!res.ok) {
      setError(res.message);

      return false;
    }

    await setAppBadge(res.data?.unread ?? 0);
    router.refresh(); // 사이드바의 안 읽음 점은 레이아웃이 그린다. 레이아웃은 이동해도 다시 그려지지 않으므로 읽음 처리 직후 새로 받는다

    return true;
  }

  async function open(item: PushNotificationView) {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      if (!item.read && !(await read({ id: item.id }))) {
        return;
      }

      router.push(item.url);
    } finally {
      setBusy(false);
    }
  }

  async function readAll() {
    setBusy(true);
    try {
      await read({ all: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={error !== null} title="처리하지 못했어요" message={error} onClose={() => setError(null)} />

      <div className="card">
        <div className="card-header d-flex flex-wrap align-items-center justify-content-between gap-2">
          <h3 className="card-title">
            받은 알림 {items.length}건 <span className="text-secondary small ms-1">안 읽음 {unread}건</span>
          </h3>
          <button type="button" className="btn btn-outline-primary" disabled={busy || unread === 0} onClick={readAll}>
            <i className="ti ti-checks me-1" aria-hidden="true" />
            모두 읽음
          </button>
        </div>

        {items.length === 0 ? (
          <div className="card-body text-center text-secondary">받은 알림이 없어요.</div>
        ) : (
          <div className="list-group list-group-flush">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`list-group-item list-group-item-action text-start ${item.read ? "" : "bg-primary-lt"}`}
                onClick={() => open(item)}
              >
                <div className="d-flex align-items-start gap-2">
                  {item.read ? null : <span className="badge bg-red mt-1 flex-shrink-0" style={{ width: "0.5rem", height: "0.5rem", padding: 0 }} aria-label="안 읽음" />}
                  <div style={{ minWidth: 0 }}>
                    <div className={item.read ? "fw-semibold" : "fw-bold"}>{item.title}</div>
                    {item.body === "" ? null : <div className="small">{item.body}</div>}
                    <div className="text-secondary small">{formatDateTime(new Date(item.createdAt))}</div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        <div className="card-footer text-secondary small">알림은 {PUSH_KEEP_DAYS}일이 지나면 자동으로 지워져요.</div>
      </div>
    </>
  );
}
