"use client";

import { useEffect, useState } from "react";

/** 안드로이드 크롬 등이 주는 설치 이벤트(표준 타입에 아직 없다). */
interface BeforeInstallPromptEvent extends Event {
  prompt:     () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** checking: 브라우저에서 판정 전 · prompt: 설치 창을 띄울 수 있음 · ios: 공유 → 홈 화면에 추가 · installed: 이미 앱으로 엶 · manual: 브라우저 메뉴에서 설치 */
export type InstallMode = "checking" | "prompt" | "ios" | "installed" | "manual";

/** 설치 방법 안내 문구. 홈 카드와 앱 설치·알림 화면이 같이 쓴다. */
export const INSTALL_GUIDE: Record<Exclude<InstallMode, "checking">, string> = {
  prompt:    "버튼을 누르면 설치 창이 떠요. 설치는 10초면 끝나요.",
  ios:       "공유 버튼(⬆️) → [홈 화면에 추가]를 눌러 주세요. 사파리는 화면 아래 가운데, 크롬은 주소창 오른쪽에 있어요.",
  installed: "이미 앱으로 열었어요.",
  manual:    "브라우저 메뉴(⋮)에서 [앱 설치] 또는 [홈 화면에 추가]를 눌러 주세요.",
};

/** PWA 설치 상태와 설치 창 띄우기. */
export function useInstallPrompt(): { mode: InstallMode; install: () => Promise<void> } {
  const [mode, setMode]     = useState<InstallMode>("checking");
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const ios        = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    // 서버 렌더와 첫 화면을 같게 두고, 브라우저에서 판정한 뒤에 바꾼다(effect 안에서 바로 setState 하지 않는다).
    const timer = setTimeout(() => setMode((current) => (current === "prompt" ? current : standalone ? "installed" : ios ? "ios" : "manual")), 0);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode("installed");

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (prompt === null) {
      return;
    }
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    setPrompt(null);
    setMode(outcome === "accepted" ? "installed" : "manual");
  }

  return { mode, install };
}
