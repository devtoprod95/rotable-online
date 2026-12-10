"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertModal } from "@/shared/components/ui/Modal";
import { MEMBER_PUSH_READ_API, PUSH_KEEP_DAYS, type PushNotificationView } from "@/features/push/domain/push-inbox";
import { setAppBadge } from "@/features/push/lib/push-client";
import { formatDateTime } from "@/shared/lib/format-date";
import { request } from "@/shared/lib/request";

/**
 * 받은 알림 목록(회원). 알림을 누르면 읽음 처리하고 그 화면으로 이동한다. [모두 읽음]은 목록을 모두 읽음으로 바꾸고 앱 아이콘 숫자 뱃지를 지운다.
 * 숫자 뱃지는 안 읽은 알림 수이고, 서버가 읽음 처리 뒤 남은 수(unread)를 돌려준다.
 * 모바일(375px): 맨 위에 안 읽은 수와 [모두 읽음](40px 이상), 아래로 알림 카드가 전체 폭으로 쌓인다.
 */
export function MemberPushList({ items, readOnly }: { items: PushNotificationView[]; readOnly: boolean }) {
  const router              = useRouter();
  const [busy, setBusy]     = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const unread              = items.filter((item) => !item.read).length;

  async function read(body: { id: number } | { all: true }): Promise<boolean> {
    const res = await request<{ unread: number }>(MEMBER_PUSH_READ_API, { method: "POST", json: body });
    if (!res.ok) {
      setError(res.message);

      return false;
    }

    await setAppBadge(res.data?.unread ?? 0);

    return true;
  }

  async function open(item: PushNotificationView) {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      if (!readOnly && !item.read && !(await read({ id: item.id }))) {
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
      if (await read({ all: true })) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AlertModal open={error !== null} title="처리하지 못했어요" message={error} onClose={() => setError(null)} />

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-zinc-600">
          안 읽은 알림 <b className="text-brand-600">{unread}</b>개
        </p>
        <button
          type="button"
          onClick={readAll}
          disabled={busy || readOnly || unread === 0}
          className="min-h-10 rounded-full border border-brand-200 bg-white px-4 text-sm font-bold text-brand-700 disabled:opacity-40"
        >
          모두 읽음
        </button>
      </div>
      {readOnly ? <p className="rounded-2xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-relaxed text-amber-900">관리자 대행 로그인 중에는 읽음 처리를 할 수 없어요. 알림을 눌러도 읽음으로 바뀌지 않아요.</p> : null}

      {items.length === 0 ? (
        <section className="card-soft rounded-3xl bg-white p-6 text-center text-sm leading-relaxed text-zinc-500">
          받은 알림이 없어요.
        </section>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => open(item)}
                className={`flex w-full flex-col gap-1 rounded-2xl border px-4 py-3 text-left ${item.read ? "border-zinc-100 bg-white" : "border-brand-200 bg-brand-50"}`}
              >
                <span className="flex items-start gap-2">
                  {item.read ? null : <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" aria-label="안 읽음" />}
                  <span className={`text-sm text-zinc-900 ${item.read ? "font-semibold" : "font-extrabold"}`}>{item.title}</span>
                </span>
                {item.body === "" ? null : <span className="text-xs leading-relaxed text-zinc-600">{item.body}</span>}
                <span className="text-[11px] text-zinc-400">{formatDateTime(new Date(item.createdAt))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-center text-xs leading-relaxed text-zinc-400">알림은 {PUSH_KEEP_DAYS}일이 지나면 자동으로 지워져요.</p>
    </>
  );
}
