"use client";

import { useEffect } from "react";

/**
 * 서비스 워커(public/sw.js)를 등록한다. 화면에는 아무것도 그리지 않는다.
 * 개발 모드에서는 등록하지 않는다(HMR·새로고침과 섞이지 않게). 예전에 개발 중 등록된 것이 있으면 지운다.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker.getRegistrations().then((list) => list.forEach((r) => void r.unregister()));
      return;
    }

    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);

  return null;
}
