"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_NOTICE_EVENT, MEMBER_PUSH_LATEST_API, MEMBER_PUSH_LIST_PATH, MEMBER_PUSH_READ_API, type PushNotificationView } from "@/features/push/domain/push-inbox";
import { request } from "@/shared/lib/request";

const SHOW_MS = 4_000; // 카드가 머무는 시간
const MOVE_MS = 350;   // 내려오고 올라가는 시간

/** 카드 맨 위 안내 문구. 운영진이 직접 보낸 알림은 따로 알려 주고, 그 밖은 새 알림이 왔다고만 알린다. */
const HEADLINE = (kind: string): string => (kind === PUSH_KIND.ADMIN_MESSAGE ? "운영진이 메시지를 보냈어요" : "새 알림이 도착했어요");

/**
 * 서비스 안의 어느 화면에 있든 새 알림이 생기면 화면 위에서 아래로 알림 카드가 내려왔다가 잠시 뒤 올라가며 사라진다.
 * 기기 푸시와 상관없다: 서버가 알림을 기록할 때 보내는 실시간 신호(SSE, MEMBER_EVENT.NOTICE)를 LiveRefresh 가 받아 브라우저 이벤트로 알리면,
 * 이 카드가 가장 최근 알림 한 건을 서버에서 읽어 보여 준다. 받은 알림 목록(/me/alerts)에서는 목록이 직접 갱신되므로 카드를 띄우지 않는다.
 * 카드 모양: 왼쪽에 분홍 종 아이콘, 오른쪽에 안내 문구("운영진이 메시지를 보냈어요" / "새 알림이 도착했어요"), 알림 제목·내용, "눌러서 확인하기", 아래에 남은 시간 막대.
 * 카드를 누르면 읽음 처리하고 알림에 정해진 화면으로 이동한다.
 * 모바일(375px): 앱 폭(최대 480px) 안에서 가로 전체, 위쪽 안전 영역 아래, 카드 높이 72px 이상.
 */
export function PushToast() {
  const router                  = useRouter();
  const pathname                = usePathname();
  const pathRef                 = useRef(pathname);
  const lastId                  = useRef(0); // 이미 보여 준 알림 중 가장 큰 id(같은 알림을 두 번 보이지 않는다)
  const timers                  = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [item, setItem]         = useState<PushNotificationView | null>(null);
  const [shown, setShown]       = useState(false);

  pathRef.current = pathname;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const hide = useCallback(() => {
    setShown(false);
    timers.current.push(setTimeout(() => setItem(null), MOVE_MS));
  }, []);

  useEffect(() => {
    async function onNotice() {
      if (document.visibilityState !== "visible") {
        return;
      }

      const res = await request<PushNotificationView | null>(MEMBER_PUSH_LATEST_API, { cache: "no-store" });
      const next = res.ok ? res.data : null;
      if (!next || next.id <= lastId.current) {
        return;
      }

      lastId.current = next.id;
      if (pathRef.current.startsWith(MEMBER_PUSH_LIST_PATH)) {
        return;
      }

      clearTimers();
      setShown(false);
      setItem(next);
      // 다음 화면 그리기에서 내려오게 해야 움직임이 보인다.
      timers.current.push(setTimeout(() => setShown(true), 30));
      timers.current.push(setTimeout(hide, SHOW_MS));
    }

    window.addEventListener(MEMBER_NOTICE_EVENT, onNotice);

    return () => {
      window.removeEventListener(MEMBER_NOTICE_EVENT, onNotice);
      clearTimers();
    };
  }, [hide]);

  async function open() {
    if (item === null) {
      return;
    }

    const target = item;
    clearTimers();
    hide();
    await request(MEMBER_PUSH_READ_API, { method: "POST", json: { id: target.id } }); // 대행 로그인 중이면 서버가 거절하지만 이동은 한다

    router.push(target.url);
    router.refresh();
  }

  if (item === null) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 mx-auto w-full max-w-[480px] px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]" role="status" aria-live="polite">
      <button
        type="button"
        onClick={open}
        style={{ transition: `transform ${MOVE_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${MOVE_MS}ms ease-out`, transform: shown ? "translateY(0)" : "translateY(-140%)", opacity: shown ? 1 : 0 }}
        className="pointer-events-auto relative flex min-h-[72px] w-full items-start gap-3 overflow-hidden rounded-3xl border border-brand-100 bg-white px-4 py-3.5 text-left shadow-[0_12px_32px_-8px_rgba(255,45,138,0.4)]"
      >
        <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-sm" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[11px] font-bold text-brand-600">{HEADLINE(item.kind)}</span>
          <span className="text-sm font-extrabold leading-snug text-zinc-900">{item.title}</span>
          {item.body === "" ? null : <span className="line-clamp-2 text-xs leading-relaxed text-zinc-600">{item.body}</span>}
          <span className="mt-0.5 text-[11px] font-semibold text-zinc-400">눌러서 확인하기 ›</span>
        </span>
        {/* 남은 시간 막대: 보이는 동안 천천히 줄어든다 */}
        <span
          className="absolute inset-x-0 bottom-0 h-1 origin-left bg-brand-300"
          style={{ transform: shown ? "scaleX(0)" : "scaleX(1)", transition: shown ? `transform ${SHOW_MS}ms linear` : "none" }}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
