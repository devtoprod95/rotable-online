"use client";

import { useSyncExternalStore } from "react";
import { OPENING_NOTICE } from "@/features/introduction/domain/opening-notice";

const CHANGE_EVENT = "opening-notice-change";
const STORAGE_KEY  = "rotable.opening-notice.dismissed"; // 값은 닫을 때의 본문. 문구가 바뀌면 다시 보인다

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === OPENING_NOTICE.body;
  } catch {
    return false;
  }
}

/**
 * 오픈 초기 안내 카드(소개가 늦어질 수 있음). 문구의 원본은 OPENING_NOTICE.
 * dismissible 이면 오른쪽 위 X 로 닫을 수 있고, 닫은 기록은 이 브라우저에만 남는다(홈). 첫 화면 같은 공개 페이지는 항상 보인다.
 * 닫을 수 있는 카드는 서버에서는 그리지 않고(저장된 값을 알 수 없어서), 브라우저에서 닫지 않았을 때만 보여 준다.
 */
export function OpeningNotice({ dismissible = false }: { dismissible?: boolean }) {
  const dismissed = useSyncExternalStore(subscribe, () => (dismissible ? readDismissed() : false), () => dismissible);

  if (dismissed) {
    return null;
  }

  function close() {
    try {
      window.localStorage.setItem(STORAGE_KEY, OPENING_NOTICE.body);
    } catch {
      // 저장하지 못해도 이번 화면에서는 닫힌다(다음에 다시 보일 수 있다)
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return (
    <section role="note" className="relative flex items-start gap-3 rounded-3xl border-2 border-amber-300 bg-amber-50 p-5 shadow-[0_6px_20px_-8px_rgba(245,158,11,0.45)]">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-300 text-xl">⏳</span>
      <div className={dismissible ? "pr-8" : ""}>
        <p className="text-base font-extrabold break-keep text-amber-950">{OPENING_NOTICE.title}</p>
        <p className="mt-1 text-sm font-medium leading-relaxed break-keep text-amber-900">{OPENING_NOTICE.body}</p>
      </div>
      {dismissible ? (
        <button type="button" onClick={close} aria-label="안내 닫기" className="absolute right-2 top-2 grid size-10 place-items-center rounded-full text-xl text-amber-800 transition hover:bg-amber-100">
          ✕
        </button>
      ) : null}
    </section>
  );
}
