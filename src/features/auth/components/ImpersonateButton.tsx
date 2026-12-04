"use client";

import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

/**
 * "대행 로그인": 새 탭에서 그 회원의 홈을 연다. 관리자 로그인은 그대로이고, 이 브라우저에 로그인돼 있던 회원은 대행 세션으로 바뀐다.
 * 클릭 직후 빈 탭을 먼저 열어 두어야 요청이 끝난 뒤에도 팝업 차단에 걸리지 않는다.
 */
export function ImpersonateButton({ memberId }: { memberId: number }) {
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // 목록의 행(ClickableRow) 안에서도 쓴다. 버튼뿐 아니라 오류 모달(행 안에 그려진다)의 클릭·키 입력도 행 이동으로 번지지 않게 막는다.
  const stop = (event: MouseEvent | KeyboardEvent) => event.stopPropagation();

  async function start(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    const tab = window.open("about:blank", "_blank");

    setBusy(true);

    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/impersonate`, { method: "POST" });
      const json = await res.json().catch(() => null);

      if (res.ok) {
        if (tab) {
          tab.location.href = `/home?as=${memberId}`; // 새 탭이 어느 회원인지 알려 준다(멀티 대행 로그인)
        } else {
          window.open(`/home?as=${memberId}`, "_blank");
        }
      } else {
        tab?.close();
        setNotice(json?.message ?? `서버에서 오류가 났어요. (${res.status})`);
      }
    } catch {
      tab?.close();
      setNotice("연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span onClick={stop} onKeyDown={stop}>
      <AdminAlert open={notice !== null} tone="danger" title="로그인할 수 없어요" message={notice ?? undefined} onClose={() => setNotice(null)} />
      <button type="button" className="btn btn-outline-secondary btn-sm text-nowrap" disabled={busy} onClick={start}>
        <i className="ti ti-user-share me-1" aria-hidden="true" />
        {busy ? "여는 중…" : "대행 로그인"}
      </button>
    </span>
  );
}
