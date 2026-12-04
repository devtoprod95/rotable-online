"use client";

import { AdminPushToggle } from "@/features/push/components/AdminPushToggle";
import { useInstallPrompt } from "@/features/pwa/components/use-install-prompt";
import { ADMIN_APP_NAME } from "@/features/pwa/domain/admin-app";

/** 이 기기의 관리자 앱 상태: 설치 여부와 [앱 설치하기](설치 창을 띄울 수 있을 때), 알림 켜기. 설치 순서는 아래 기기별 안내를 본다. */
export function AdminInstallCard() {
  const { mode, install } = useInstallPrompt();

  const status = {
    checking:  "이 기기를 확인하고 있어요…",
    prompt:    "버튼을 누르면 설치 창이 떠요.",
    ios:       "아래 아이폰 순서대로 홈 화면에 추가해 주세요.",
    installed: "이 기기에는 이미 설치했어요(앱으로 열려 있어요).",
    manual:    "브라우저 메뉴(⋮)의 [앱 설치]·[홈 화면에 추가]로 설치해 주세요.",
  }[mode];

  return (
    <div className="card">
      <div className="card-body d-flex flex-column flex-md-row align-items-md-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/admin-icon-192.png" alt="" width={64} height={64} className="rounded-3 flex-shrink-0" />
        <div className="flex-fill" style={{ minWidth: 0 }}>
          <div className="fw-bold fs-3">{ADMIN_APP_NAME}</div>
          <div>{status}</div>
        </div>
        <div className="d-grid gap-2 d-md-flex">
          {mode === "prompt" ? (
            <button type="button" className="btn btn-primary" onClick={() => void install()}>
              <i className="ti ti-download me-1" aria-hidden="true" />앱 설치하기
            </button>
          ) : null}
          <AdminPushToggle />
        </div>
      </div>
    </div>
  );
}
