"use client";

import { primaryButtonClass, secondaryButtonClass } from "@/shared/components/form-ui";
import { INSTALL_GUIDE, useInstallPrompt } from "@/features/pwa/components/use-install-prompt";
import { PUSH_CONDITION_ANCHOR } from "@/features/push/domain/push";

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/**
 * 앱 설치·알림 화면의 설치 안내. 설치 창을 띄울 수 있으면 버튼을 보여 주고, 아니면 아래 "알림을 받으려면"의 OS 별 순서로 이동하는 버튼 하나를 둔다.
 * 순서 문구는 그곳(PUSH_CONDITIONS)에만 있다.
 */
export function InstallGuide() {
  const { mode, install } = useInstallPrompt();

  if (mode === "checking") {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      {mode === "prompt" ? (
        <button type="button" onClick={() => void install()} className={primaryButtonClass}>📌 홈 화면에 추가</button>
      ) : null}
      <p className={mode === "installed" ? "text-sm font-semibold text-brand-700" : "rounded-2xl bg-brand-50 px-4 py-3 text-sm font-semibold leading-relaxed text-brand-700"}>
        {mode === "installed" ? "✅ " : ""}
        {INSTALL_GUIDE[mode]}
      </p>
      {mode === "ios" || mode === "manual" ? (
        <button type="button" onClick={() => scrollTo(mode === "ios" ? PUSH_CONDITION_ANCHOR.ios : PUSH_CONDITION_ANCHOR.android)} className={secondaryButtonClass + " text-sm"}>
          {mode === "ios" ? "아이폰" : "안드로이드"} 순서 보기 ↓
        </button>
      ) : null}
    </div>
  );
}
