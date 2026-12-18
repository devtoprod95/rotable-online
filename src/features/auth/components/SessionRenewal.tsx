"use client";

import { useEffect } from "react";

export function SessionRenewal({ scope }: { scope: "admin" | "member" }) {
  useEffect(() => {
    let nextCheck = 0;

    function renew() {
      if (document.visibilityState !== "visible" || Date.now() < nextCheck) {
        return;
      }

      nextCheck = Date.now() + 60 * 60 * 1000;
      void fetch("/api/auth/renew", { method: "POST", headers: { "x-renew-session": scope } })
        .catch(() => { nextCheck = Date.now() + 60_000; });
    }

    const events = ["visibilitychange", "pointerdown", "keydown", "scroll"];
    renew();
    events.forEach((event) => document.addEventListener(event, renew, { passive: true }));
    return () => events.forEach((event) => document.removeEventListener(event, renew));
  }, [scope]);

  return null;
}
