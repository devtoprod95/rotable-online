"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { PUSH_TEST_TARGETS, pushTestBody } from "@/features/push/domain/push";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

/** 회원 상세의 [테스트 알림]. 이 회원이 알림을 켠 모든 기기로 테스트 알림을 보낸다. devices: 알림을 켠 기기 수. */
export function PushTestButton({ memberId, devices }: { memberId: number; devices: number }) {
  const router                = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ title: string; message: string; tone: "danger" | "success" } | null>(null);
  const [path, setPath]       = useState<string>(PUSH_TEST_TARGETS[0].path);
  const target                = PUSH_TEST_TARGETS.find((t) => t.path === path) ?? PUSH_TEST_TARGETS[0];

  async function send() {
    setBusy(true);

    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/push-test`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) });
      const json = await res.json().catch(() => null);

      setConfirm(false);
      setNotice(res.ok ? { title: "테스트 알림을 보냈어요", message: json?.message ?? "", tone: "success" } : { title: "보내지 못했어요", message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, tone: "danger" });
      router.refresh();
    } catch {
      setConfirm(false);
      setNotice({ title: "보내지 못했어요", message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminAlert open={notice !== null} tone={notice?.tone} title={notice?.title ?? ""} message={notice?.message} onClose={() => setNotice(null)} />
      <AdminConfirm
        open={confirm}
        title="테스트 알림을 보낼까요?"
        message={
          <div className="text-start">
            <p className="mb-2">이 회원이 알림을 켠 기기 {devices}대로 테스트 알림을 보내요. 회원 휴대폰에 실제로 알림이 떠요.</p>
            <label className="form-label mb-1" htmlFor={`push-target-${memberId}`}>알림을 누르면 이동할 화면</label>
            <select id={`push-target-${memberId}`} className="form-select mb-2" value={path} onChange={(e) => setPath(e.target.value)}>
              {PUSH_TEST_TARGETS.map((t) => (
                <option key={t.path} value={t.path}>{t.label} ({t.path})</option>
              ))}
            </select>
            <div className="text-secondary small">보낼 내용: 🔔 테스트 알림이에요 · {pushTestBody(target.label)}</div>
          </div>
        }
        confirmText={busy ? "보내는 중…" : "보내기"}
        busy={busy}
        onConfirm={send}
        onClose={() => setConfirm(false)}
      />
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => setConfirm(true)} title={devices === 0 ? "알림을 켠 기기가 없어요" : undefined}>
        <i className="ti ti-bell-ringing me-1" />
        테스트 알림 <span className="badge bg-secondary-lt ms-1">{devices}대</span>
      </button>
    </>
  );
}
