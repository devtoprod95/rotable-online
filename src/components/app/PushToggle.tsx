"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { primaryButtonClass, secondaryButtonClass } from "@/components/form-ui";
import { APP_SETUP_PATH, PUSH_API_URL } from "@/domain/push";
import { unsubscribeThisDevice } from "@/lib/push-client";

/**
 * 이 기기의 웹 푸시 알림 켜기·끄기 버튼. 홈의 설치·알림 안내와 내 정보가 같이 쓴다.
 * 상태는 저장하지 않고 브라우저(알림 권한·서비스 워커의 구독)에서 읽는다. 구독 정보의 원본은 서버의 member_push_subscriptions.
 */
export type PushState =
  | "checking"
  | "unsupported" // 이 브라우저는 웹 푸시를 지원하지 않음
  | "ios-install" // 아이폰·아이패드: 홈 화면에 추가한 앱에서만 켤 수 있음
  | "not-ready"   // 서비스 워커가 아직 없음(개발 모드·첫 방문 직후)
  | "disabled"    // 서버에 알림 키가 없음
  | "denied"      // 사용자가 알림을 차단함
  | "off"
  | "on";

const isIos        = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** VAPID 공개 키(base64url)를 브라우저 구독 API 가 받는 바이트로 바꾼다. */
function keyToBytes(key: string): Uint8Array<ArrayBuffer> {
  const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw    = atob(base64);
  const bytes  = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }

  return bytes;
}

async function readState(): Promise<PushState> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  }
  if (isIos() && !isStandalone()) {
    return "ios-install";
  }
  if (Notification.permission === "denied") {
    return "denied";
  }

  const reg = await navigator.serviceWorker.getRegistration();
  if (reg === undefined) {
    return "not-ready";
  }

  return (await reg.pushManager.getSubscription()) ? "on" : "off";
}

const NOTE: Partial<Record<PushState, string>> = {
  "unsupported": "이 브라우저는 알림을 지원하지 않아요. 아래 조건을 확인해 주세요.",
  "ios-install": "아이폰은 사파리·크롬 화면에서는 알림을 켤 수 없어요. 홈 화면에 추가한 앱 아이콘으로 열어 주세요.",
  "not-ready":   "알림 준비 중이에요. 잠시 뒤 화면을 새로 고쳐 주세요. (HTTPS 또는 localhost 주소에서만 켤 수 있어요)",
  "disabled":    "지금은 알림을 보낼 수 없어요. 운영진이 준비하고 있어요.",
  "denied":      "알림이 차단되어 있어요. 휴대폰(브라우저) 설정에서 이 사이트의 알림을 허용해 주세요.",
  "on":          "이 기기에서 알림을 받고 있어요.",
};

/**
 * showNote: 버튼 아래에 상태 안내를 보여 줄지(홈의 짧은 카드는 숨긴다). 숨겼을 때 켤 수 없는 상태면 버튼 대신 자세한 안내 화면으로 보낸다.
 * buttonClassName: 버튼에 덧붙일 클래스(홈에서 옆 버튼과 높이를 맞춘다).
 */
export function PushToggle({ onStateChange, showNote = true, buttonClassName = "" }: { onStateChange?: (state: PushState) => void; showNote?: boolean; buttonClassName?: string }) {
  const [state, setState]     = useState<PushState>("checking");
  const [busy, setBusy]       = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const update = useCallback((next: PushState) => {
    setState(next);
    onStateChange?.(next);
  }, [onStateChange]);

  useEffect(() => {
    void readState().then(update).catch(() => update("unsupported"));
  }, [update]);

  async function turnOn() {
    setBusy(true);
    setMessage(null);

    try {
      const keyRes    = await fetch(PUSH_API_URL);
      const publicKey = (await keyRes.json().catch(() => null))?.data?.publicKey ?? "";
      if (!keyRes.ok || publicKey === "") {
        update("disabled");
        return;
      }

      if ((await Notification.requestPermission()) !== "granted") {
        update(Notification.permission === "denied" ? "denied" : "off");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) }));
      const res = await fetch(PUSH_API_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
      if (!res.ok) {
        setMessage((await res.json().catch(() => null))?.message ?? "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }

      update("on");
    } catch {
      setMessage("알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setMessage(null);

    try {
      await unsubscribeThisDevice();
      update("off");
    } catch {
      setMessage("알림을 끄지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const note = message ?? NOTE[state];

  if (!showNote && state !== "on" && state !== "off" && state !== "checking") {
    return <Link href={APP_SETUP_PATH} className={primaryButtonClass + " " + buttonClassName}>🔔 알림 받기</Link>;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {state === "on" ? (
        <button type="button" onClick={() => void turnOff()} disabled={busy} className={secondaryButtonClass + " " + buttonClassName}>
          {busy ? "처리 중…" : "🔔 알림 끄기"}
        </button>
      ) : (
        <button type="button" onClick={() => void turnOn()} disabled={busy || state !== "off"} className={primaryButtonClass + " " + buttonClassName}>
          {busy ? "처리 중…" : "🔔 알림 받기"}
        </button>
      )}
      {showNote && note ? <p className="text-xs leading-relaxed text-zinc-500">{note}</p> : null}
      {!showNote && message ? <p className="text-xs leading-relaxed text-red-500">{message}</p> : null}
    </div>
  );
}
