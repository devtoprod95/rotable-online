"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

const SHOW_DELAY_MS = 120;    // 바로 끝나는 이동·불러오기에서는 깜빡이지 않게 잠깐 기다린다
const HIDE_DELAY_MS = 80;     // 자리표시가 이어서 바뀌는 사이(틀 → 페이지)에 꺼졌다 켜지지 않게 잠깐 기다린다
const GIVE_UP_MS    = 10_000; // 링크 이동이 끝나지 않아도 스피너가 영원히 남지 않게 한다

/**
 * 화면에 떠 있는 불러오는 자리(LoadingMark)의 수. 단일 저장소.
 * 자리표시가 여러 개(틀·페이지·카드)여도 스피너는 NavigationLoading 하나만 그린다.
 */
let loadingCount = 0;
const listeners  = new Set<() => void>();
const notify     = () => listeners.forEach((listener) => listener());
const subscribe  = (listener: () => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

/**
 * Suspense 자리표시에 넣는다. 화면에는 빈 자리만 그리고, 떠 있는 동안 정중앙 스피너를 켠다.
 * 페이지마다 스피너를 직접 그리지 않는다(스피너가 두 개 뜨지 않게).
 */
export function LoadingMark({ minHeight = "50vh" }: { minHeight?: string }) {
  useEffect(() => {
    loadingCount += 1;
    notify();

    return () => {
      loadingCount -= 1;
      notify();
    };
  }, []);

  return <div aria-hidden="true" style={{ minHeight }} />;
}

/**
 * 화면 정중앙의 "로딩 중..." 스피너. 앱 틀마다 하나만 둔다.
 * 켜지는 때: 다른 화면으로 가는 링크를 누른 뒤 주소가 바뀌기 전, 또는 불러오는 자리(LoadingMark)가 떠 있는 동안.
 */
export function NavigationLoading({ variant }: { variant: "member" | "admin" }) {
  const pathname                    = usePathname();
  const marks                       = useSyncExternalStore(subscribe, () => loadingCount, () => 0);
  const [clicked, setClicked]       = useState(false);
  const [visible, setVisible]       = useState(false);
  const [lastPathname, setLastPath] = useState(pathname);
  const busy                        = clicked || marks > 0;

  // 주소가 바뀌면 링크 이동은 끝났다(이후 남은 불러오기는 LoadingMark 가 맡는다). 그리는 중에 바로 맞춘다.
  if (pathname !== lastPathname) {
    setLastPath(pathname);
    setClicked(false);
  }

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || (anchor.target !== "" && anchor.target !== "_self") || anchor.hasAttribute("download")) {
        return;
      }

      const url = new URL(anchor.href, window.location.href);
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname) {
        setClicked(true);
      }
    };

    document.addEventListener("click", onClick);

    return () => document.removeEventListener("click", onClick);
  }, []);

  // setState 는 타이머 안에서만 한다.
  useEffect(() => {
    const timer = setTimeout(() => setVisible(busy), busy ? SHOW_DELAY_MS : HIDE_DELAY_MS);

    return () => clearTimeout(timer);
  }, [busy]);

  useEffect(() => {
    if (!clicked) {
      return;
    }

    const timer = setTimeout(() => setClicked(false), GIVE_UP_MS);

    return () => clearTimeout(timer);
  }, [clicked]);

  if (!visible) {
    return null;
  }

  return variant === "admin" ? (
    <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center" style={{ zIndex: 1040, pointerEvents: "none" }} role="status" aria-live="polite">
      <div className="card shadow">
        <div className="card-body d-flex flex-column align-items-center gap-2 px-5 py-4">
          <div className="spinner-border text-primary" aria-hidden="true" />
          <div className="text-secondary">로딩 중...</div>
        </div>
      </div>
    </div>
  ) : (
    <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-white/90 px-8 py-6 shadow-lg backdrop-blur">
        <span className="size-9 animate-spin rounded-full border-4 border-brand-100 border-t-brand-500" aria-hidden="true" />
        <span className="text-sm font-bold text-brand-600">로딩 중...</span>
      </div>
    </div>
  );
}
