"use client";

import { primaryButtonClass } from "@/components/form-ui";
import { INSTALL_GUIDE, useInstallPrompt } from "@/components/app/use-install-prompt";

/** 앱 설치·알림 화면의 설치 안내. 설치 창을 띄울 수 있으면 버튼, 아니면 기기에 맞는 방법을 보여 준다. */
export function InstallGuide() {
  const { mode, install } = useInstallPrompt();

  if (mode === "checking") {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {mode === "prompt" ? (
        <button type="button" onClick={() => void install()} className={primaryButtonClass}>📲 앱으로 설치하기</button>
      ) : null}
      <p className={mode === "installed" ? "text-sm font-semibold text-brand-700" : "rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold leading-relaxed text-brand-700"}>
        {mode === "installed" ? "✅ " : ""}
        {INSTALL_GUIDE[mode]}
      </p>
    </div>
  );
}
