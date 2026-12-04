"use client";

import { useEffect } from "react";
import { IMPERSONATION_HEADER, IMPERSONATION_STORAGE_KEY, IMPERSONATION_SWITCH_PATH } from "@/features/auth/server/session-cookie";

/**
 * 관리자 대행 로그인 멀티 탭. 이 탭이 어느 회원으로 대행 중인지 sessionStorage(탭마다 따로)에 기억하고,
 * 1) 탭이 다시 보일 때 서버에 알려 session 쿠키를 이 회원의 것으로 되돌린다(다른 탭이 다른 회원으로 바꿔 놓았을 수 있다).
 * 2) 이 탭이 보내는 모든 요청에 회원 번호를 실어 보낸다. 서버는 쿠키의 회원과 다르면 그 요청을 거절한다(다른 회원으로 OK 를 보내는 사고 방지).
 * 대행 로그인을 시작한 직후 열리는 탭의 주소에는 ?as=회원번호 가 붙어 있고, 읽은 뒤 주소에서 지운다.
 * 화면에는 아무것도 그리지 않는다. 대행 중일 때만 배너가 함께 그린다.
 */
export function ImpersonationTabGuard({ memberId }: { memberId: number }) {
  useEffect(() => {
    const url     = new URL(window.location.href);
    const asParam = Number(url.searchParams.get("as"));
    if (Number.isInteger(asParam) && asParam > 0) {
      sessionStorage.setItem(IMPERSONATION_STORAGE_KEY, String(asParam));
      url.searchParams.delete("as");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }

    const stored = Number(sessionStorage.getItem(IMPERSONATION_STORAGE_KEY));
    const mine   = Number.isInteger(stored) && stored > 0 ? stored : memberId;
    sessionStorage.setItem(IMPERSONATION_STORAGE_KEY, String(mine));

    const originalFetch = window.fetch;
    window.fetch        = (input, init) => {
      const target = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (new URL(target, window.location.href).origin !== window.location.origin) {
        return originalFetch(input, init);
      }

      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      headers.set(IMPERSONATION_HEADER, String(mine));

      return originalFetch(input, { ...init, headers });
    };

    /** session 쿠키를 이 탭의 회원으로 되돌린다. 이 화면이 다른 회원으로 그려졌었다면 다시 불러온다. */
    async function sync(reloadIfDifferent: boolean) {
      const res = await originalFetch(IMPERSONATION_SWITCH_PATH, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: mine }) }).catch(() => null);

      if (res?.ok && reloadIfDifferent && mine !== memberId) {
        window.location.reload();
      }
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void sync(false);
      }
    };

    void sync(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);

    return () => {
      window.fetch = originalFetch;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [memberId]);

  return null;
}
