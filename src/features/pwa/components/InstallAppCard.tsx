"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { primaryButtonClass } from "@/shared/components/form-ui";
import { PushToggle, type PushState } from "@/features/push/components/PushToggle";
import { useInstallPrompt } from "@/features/pwa/components/use-install-prompt";
import { APP_SETUP_PATH } from "@/features/push/domain/push";

const DISMISS_KEY = "rotable-install-dismissed";

/** 알림 받기·앱 설치 버튼. 모바일에서도 두 버튼 높이가 같도록 높이와 글자 크기를 고정한다. */
export const APP_ACTION_BUTTON = "flex h-12 items-center justify-center whitespace-nowrap px-2 py-0 text-sm";

/**
 * 홈의 짧은 "알림 받기 · 앱 설치" 카드. 자세한 방법과 기기별 조건은 APP_SETUP_PATH 화면에서 보여 준다.
 * 닫기를 눌렀거나, 이미 앱으로 열고 알림도 켠 기기에서는 보이지 않는다.
 */
export function InstallAppCard() {
  const { mode, install }         = useInstallPrompt();
  const [dismissed, setDismissed] = useState(true); // 판정 전에는 숨겨 서버 렌더와 첫 화면을 같게 둔다
  const [push, setPush]           = useState<PushState>("checking");

  useEffect(() => {
    const timer = setTimeout(() => setDismissed(localStorage.getItem(DISMISS_KEY) === "1"), 0);

    return () => clearTimeout(timer);
  }, []);

  if (dismissed || mode === "checking" || (mode === "installed" && push === "on")) {
    return null;
  }

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  }

  return (
    <section className="card-soft relative rounded-3xl bg-white p-4">
      <button type="button" onClick={dismiss} aria-label="닫기" className="absolute top-2.5 right-3.5 text-lg text-zinc-400 hover:text-zinc-600">×</button>
      <p className="pr-6 text-sm font-extrabold text-zinc-900">🔔 새로운 소개가 오면 바로 알려 드릴게요</p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <PushToggle onStateChange={setPush} showNote={false} buttonClassName={APP_ACTION_BUTTON} />
        {mode === "prompt" ? (
          <button type="button" onClick={() => void install()} className={primaryButtonClass + " " + APP_ACTION_BUTTON}>📌 홈 화면에 추가</button>
        ) : mode === "installed" ? (
          <span className={primaryButtonClass + " " + APP_ACTION_BUTTON + " cursor-default opacity-50"}>✅ 추가 완료</span>
        ) : (
          // 아이폰·브라우저 메뉴 설치는 버튼으로 띄울 수 없어 방법 안내 화면으로 보낸다.
          <Link href={APP_SETUP_PATH} className={primaryButtonClass + " " + APP_ACTION_BUTTON}>📌 홈 화면에 추가</Link>
        )}
      </div>

      <Link href={APP_SETUP_PATH} className="mt-2 block text-right text-xs font-semibold text-brand-600">추가 방법 · 알림 받는 조건 ›</Link>
    </section>
  );
}
