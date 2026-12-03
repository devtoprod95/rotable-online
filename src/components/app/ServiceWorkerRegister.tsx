"use client";

import { useEffect } from "react";

/**
 * 서비스 워커(public/sw.js)를 등록한다. 화면에는 아무것도 그리지 않는다.
 * 개발 모드에서도 등록한다(알림·설치를 로컬에서 시험할 수 있게). sw.js 는 화면 이동만 그대로 네트워크로 넘기고(끊겼을 때만 오프라인 안내),
 * 개발 서버의 HMR(웹소켓)·스크립트 요청은 건드리지 않는다.
 * 서비스 워커는 HTTPS 또는 localhost 에서만 동작한다. 휴대폰에서 PC 의 IP 주소(http://192.168.…)로 열면 등록되지 않는다.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    void navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
  }, []);

  return null;
}
