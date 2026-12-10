"use client";

import { useEffect, useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { ADMIN_PUSH_API_URL } from "@/features/push/domain/admin-push";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

/** 관리자 앱 서비스 워커 주소·범위. 회원 앱(/sw.js, 범위 /)보다 범위가 좁아 관리자 화면에서는 이 워커가 맡는다. */
const SW_URL   = "/admin-sw.js";
const SW_SCOPE = "/admin";

function keyToBytes(key: string): Uint8Array<ArrayBuffer> {
  const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw    = atob(base64);
  const bytes  = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }

  return bytes;
}

type State = "loading" | "unsupported" | "off" | "on" | "denied";

/**
 * 관리자 앱 알림 켜기·끄기(사이드바 아래). 관리자 서비스 워커를 등록하고, 켜면 이 기기를 구독해 서버(admin_push_subscriptions)에 저장한 뒤 테스트 알림을 보낸다.
 * 서버에 VAPID 키가 없거나 브라우저가 알림을 지원하지 않으면 숨긴다. 아이폰은 홈 화면에 추가한 관리자 앱에서만 알림을 받을 수 있다.
 */
export function AdminPushToggle() {
  const [state, setState]   = useState<State>("loading");
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState("unsupported");
        return;
      }

      try {
        const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" });
        const sub = await reg.pushManager.getSubscription();
        setState(Notification.permission === "denied" ? "denied" : sub ? "on" : "off");
      } catch {
        setState("unsupported");
      }
    })();
  }, []);

  async function turnOn() {
    setBusy(true);
    try {
      const keyRes    = await adminFetch(ADMIN_PUSH_API_URL, { cache: "no-store" });
      const publicKey = (await keyRes.json().catch(() => null))?.data?.publicKey as string | undefined;
      if (!publicKey) {
        setNotice({ ok: false, message: "서버에 알림 설정(VAPID 키)이 없어요." });
        return;
      }

      if ((await Notification.requestPermission()) !== "granted") {
        setState("denied");
        setNotice({ ok: false, message: "알림이 허용되지 않았어요. 브라우저·휴대폰 설정에서 이 사이트의 알림을 허용해 주세요." });
        return;
      }

      const reg = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey) }));
      const res = await adminFetch(`${ADMIN_PUSH_API_URL}?test=1`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });

      setState(res.ok ? "on" : "off");
      setNotice({ ok: res.ok, message: res.ok ? "이 기기로 관리자 알림을 받아요. 테스트 알림을 보냈어요." : "알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요." });
    } catch {
      setNotice({ ok: false, message: "알림을 켜지 못했어요. 아이폰은 홈 화면에 추가한 관리자 앱에서 켜 주세요." });
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE);
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await adminFetch(ADMIN_PUSH_API_URL, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
        await sub.unsubscribe();
      }
      setState("off");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading" || state === "unsupported") {
    return null;
  }

  return (
    <>
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "알림을 켰어요" : "알림을 켤 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <button
        type="button"
        className={`btn btn-sm ${state === "on" ? "btn-success" : state === "denied" ? "btn-outline-danger" : "btn-outline-secondary"}`}
        title={state === "on" ? "알림이 켜져 있어요. 누르면 이 기기의 관리자 알림을 꺼요" : state === "denied" ? "브라우저 설정에서 알림을 허용해 주세요" : "알림이 꺼져 있어요. 누르면 이 기기로 관리자 알림을 받아요"}
        aria-pressed={state === "on"}
        disabled={busy || state === "denied"}
        onClick={state === "on" ? turnOff : turnOn}
      >
        <i className={`ti ${state === "on" ? "ti-bell-ringing" : state === "denied" ? "ti-bell-x" : "ti-bell-off"}`} aria-hidden="true" />
        <span className="adm-btn-label ms-1">{state === "on" ? "알림 켜짐" : state === "denied" ? "알림 차단됨" : "알림 꺼짐 · 켜기"}</span>
      </button>
    </>
  );
}
