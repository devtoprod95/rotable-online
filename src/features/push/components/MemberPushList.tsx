"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AlertModal } from "@/shared/components/ui/Modal";
import { PUSH_KIND } from "@/features/push/domain/push";
import { ADMIN_MESSAGE_KEEP_DAYS, MEMBER_PUSH_READ_API, PUSH_KEEP_DAYS, type PushNotificationView } from "@/features/push/domain/push-inbox";
import { setAppBadge } from "@/features/push/lib/push-client";
import { formatDateTime } from "@/shared/lib/format-date";
import { request } from "@/shared/lib/request";

/**
 * 받은 알림 목록(회원). 탭: [서비스 알림](소개·결제 등 자동 알림, 7일 보관) · [운영진 알림](운영진이 직접 보낸 알림, 30일 보관). 탭마다 안 읽은 수를 보여 준다.
 * 탭에 들어오면(처음 열린 탭 포함) 그 탭의 안 읽은 알림을 자동으로 읽음 처리하고 앱 아이콘 숫자 뱃지·헤더 빨간 점을 맞춘다. 관리자 대행 로그인 중에는 읽음 처리하지 않는다.
 * 방금 읽음 처리된 알림도 이 화면을 떠나기 전까지는 "새 알림" 표시를 남겨 어떤 알림이 새로 온 것인지 알 수 있다. 알림을 누르면 그 화면으로 이동한다.
 * 모바일(375px): 맨 위에 탭 두 개(전체 폭 반반, 40px 이상), 그 아래 새 알림 수, 알림 카드가 전체 폭으로 쌓인다.
 */
export function MemberPushList({ items, readOnly }: { items: PushNotificationView[]; readOnly: boolean }) {
  const router              = useRouter();
  const [busy, setBusy]     = useState(false);
  const [error, setError]   = useState<string | null>(null);
  const [tab, setTab]       = useState<"service" | "admin">("service");
  const fresh               = useRef<Set<number>>(new Set()); // 이 화면에서 처음 본 안 읽은 알림 id(읽음 처리돼도 표시를 남긴다)
  const tabItems            = (key: "service" | "admin") => items.filter((item) => (item.kind === PUSH_KIND.ADMIN_MESSAGE) === (key === "admin"));
  const shown               = tabItems(tab);

  for (const item of items) {
    if (!item.read && !readOnly) {
      fresh.current.add(item.id);
    }
  }

  const isFresh     = (item: PushNotificationView) => !item.read || fresh.current.has(item.id);
  const freshCount  = (key: "service" | "admin") => tabItems(key).filter(isFresh).length;
  const unreadCount = (key: "service" | "admin") => tabItems(key).filter((item) => !item.read).length;
  const unread      = unreadCount(tab);

  // 탭에 들어오면 그 탭의 안 읽은 알림을 읽음 처리한다(대행 로그인은 처리하지 않는다).
  useEffect(() => {
    if (readOnly || unread === 0) {
      return;
    }

    void (async () => {
      const res = await request<{ unread: number }>(MEMBER_PUSH_READ_API, { method: "POST", json: { tab } });
      if (res.ok) {
        await setAppBadge(res.data?.unread ?? 0);
        router.refresh();
      }
    })();
  }, [tab, readOnly, unread, router]);

  async function open(item: PushNotificationView) {
    if (busy) {
      return;
    }

    setBusy(true);
    try {
      if (!readOnly && !item.read) {
        const res = await request<{ unread: number }>(MEMBER_PUSH_READ_API, { method: "POST", json: { id: item.id } });
        if (!res.ok) {
          setError(res.message);

          return;
        }

        await setAppBadge(res.data?.unread ?? 0);
      }

      router.push(item.url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AlertModal open={error !== null} title="처리하지 못했어요" message={error} onClose={() => setError(null)} />

      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="알림 종류">
        {(["service", "admin"] as const).map((key) => {
          const count = unreadCount(key);
          const on    = key === tab;

          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(key)}
              className={`min-h-10 rounded-full border px-3 text-sm font-bold ${on ? "border-brand-500 bg-brand-500 text-white" : "border-brand-200 bg-white text-brand-700"}`}
            >
              {key === "service" ? "서비스 알림" : "운영진 알림"}
              {count > 0 ? <span className={`ml-1.5 rounded-full px-1.5 text-[11px] font-extrabold ${on ? "bg-white text-brand-600" : "bg-brand-500 text-white"}`}>{count}</span> : null}
            </button>
          );
        })}
      </div>

      {freshCount(tab) > 0 ? (
        <p className="text-sm font-semibold text-zinc-600">
          새 알림 <b className="text-brand-600">{freshCount(tab)}</b>개가 도착했어요
        </p>
      ) : null}
      {readOnly ? <p className="rounded-2xl bg-amber-50 px-3 py-2 text-xs font-semibold leading-relaxed text-amber-900">관리자 대행 로그인 중에는 읽음 처리를 하지 않아요. 알림 탭을 열거나 알림을 눌러도 읽음으로 바뀌지 않아요.</p> : null}

      {shown.length === 0 ? (
        <section className="card-soft rounded-3xl bg-white p-6 text-center text-sm leading-relaxed text-zinc-500">
          {tab === "admin" ? "운영진이 보낸 알림이 없어요." : "받은 알림이 없어요."}
        </section>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => open(item)}
                className={`flex w-full flex-col gap-1 rounded-2xl border px-4 py-3 text-left ${isFresh(item) ? "border-brand-200 bg-brand-50" : "border-zinc-100 bg-white"}`}
              >
                <span className="flex items-start gap-2">
                  {isFresh(item) ? <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" aria-label="새 알림" /> : null}
                  <span className={`text-sm text-zinc-900 ${isFresh(item) ? "font-extrabold" : "font-semibold"}`}>{item.title}</span>
                </span>
                {item.body === "" ? null : <span className="text-xs leading-relaxed text-zinc-600">{item.body}</span>}
                <span className="text-[11px] text-zinc-400">{formatDateTime(new Date(item.createdAt))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-center text-xs leading-relaxed text-zinc-400">{tab === "admin" ? `운영진이 보낸 알림은 ${ADMIN_MESSAGE_KEEP_DAYS}일이 지나면 자동으로 지워져요.` : `서비스 알림은 ${PUSH_KEEP_DAYS}일이 지나면 자동으로 지워져요.`}</p>
    </>
  );
}
