"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/components/admin/AdminModal";
import { GENDER_OPTIONS, MEMBER_STATUS_LABEL, SELECTABLE_MEMBER_STATUSES } from "@/domain/member-options";
import { adminFetch } from "@/lib/admin-fetch";

const COUNTS         = [1, 5, 10, 20, 50];
const STATUS_CHOICES = [
  ...SELECTABLE_MEMBER_STATUSES.map((status) => ({ value: status as string, label: MEMBER_STATUS_LABEL[status] })),
  { value: "mixed", label: "섞어서(무작위)" },
];
const GENDER_CHOICES = [...GENDER_OPTIONS.map((g) => ({ value: g.value as string, label: g.label })), { value: "mixed", label: "섞어서(무작위)" }];

/**
 * 로컬 개발 전용 "더미 회원 추가". 인원·상태·성별을 골라 만든다. (사진은 만들지 않는다)
 * 회원 관리 화면이 NODE_ENV 가 production 이 아닐 때만 그리고, API 도 운영에서는 404 로 막는다.
 */
export function DummyMembersCard() {
  const router              = useRouter();
  const [count, setCount]   = useState(String(COUNTS[1]));
  const [status, setStatus] = useState("mixed");
  const [gender, setGender] = useState("mixed");
  const [busy, setBusy]     = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  async function create() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/dev/dummy-members", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ count: Number(count), status, gender }),
      });
      const json = await res.json().catch(() => null);

      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } catch {
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card border-warning">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "만들었어요" : "만들 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <div className="card-header">
        <h3 className="card-title">
          <i className="ti ti-flask me-2 text-warning" />
          더미 회원 추가 (로컬 전용)
        </h3>
      </div>
      <div className="card-body">
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-2">
            <label className="form-label">인원</label>
            <select className="form-select" value={count} onChange={(e) => setCount(e.target.value)}>
              {COUNTS.map((n) => <option key={n} value={n}>{n}명</option>)}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label">상태</label>
            <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS_CHOICES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label">성별</label>
            <select className="form-select" value={gender} onChange={(e) => setGender(e.target.value)}>
              {GENDER_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </div>
          <div className="col-6 col-md-4">
            <button type="button" className="btn btn-warning w-100" disabled={busy} onClick={create}>
              <i className="ti ti-plus me-1" />
              {busy ? "만드는 중…" : "더미 회원 만들기"}
            </button>
          </div>
        </div>
        <div className="text-secondary small mt-2">비밀번호는 모두 1234예요. 사진은 만들지 않아요.</div>
      </div>
    </div>
  );
}
