"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { CollapsibleCard } from "@/shared/components/admin/CollapsibleCard";
import { GENDER_OPTIONS, MEMBER_STATUS, MEMBER_STATUS_LABEL, PREF_PICK_LIMIT, SELECTABLE_MEMBER_STATUSES } from "@/features/member/domain/member-options";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { planCountText } from "@/features/payment/domain/payment";

const COUNTS         = [1, 5, 10, 20, 50];
const STATUS_CHOICES = SELECTABLE_MEMBER_STATUSES.map((status) => ({ value: status as string, label: MEMBER_STATUS_LABEL[status] }));
const GENDER_ALL     = "all"; // 남녀 모두: 성별마다 인원만큼 만든다
const GENDER_CHOICES = [...GENDER_OPTIONS.map((g) => ({ value: g.value as string, label: g.label })), { value: GENDER_ALL, label: "남녀 모두 (각각 인원만큼)" }];

const countOptions = (min: number, max: number) =>
  Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => <option key={n} value={n}>{n}개</option>);

/**
 * 로컬 개발 전용 "더미 회원 추가". 인원·상태·성별을 골라 만든다. (사진은 만들지 않는다)
 * 회원 관리 화면이 로컬 개발에서는 항상, 운영에서는 최고관리자에게만 그린다. API 도 같은 조건으로 막는다.
 */
export function DummyMembersCard({ plans }: { plans: { id: number; name: string; profileCount: number; unlimited: boolean }[] }) {
  const router              = useRouter();
  const [count, setCount]   = useState(String(COUNTS[1]));
  const [status, setStatus] = useState(String(MEMBER_STATUS.ACTIVE));
  const [gender, setGender] = useState(String(GENDER_OPTIONS[0].value));
  const [planId, setPlanId]   = useState(String(plans[0]?.id ?? ""));
  const [picks, setPicks]     = useState(String(PREF_PICK_LIMIT.DEFAULT));
  const [busy, setBusy]       = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  async function create() {
    setBusy(true);

    try {
      const res = await adminRequest("/api/admin/dev/dummy-members", {
        method:  "POST",
        json:    { count: Number(count), status, gender, planId: Number(planId), picks: Number(picks) },
      });

      setNotice({ message: res.message, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  // 개발 환경에서만: 회원 데이터 전부 지우기(`npm run db:reset-members -- --yes`). 삭제 로직은 scripts/reset-members.mjs 한 곳.
  async function reset() {
    setBusy(true);

    try {
      const res = await adminRequest("/api/admin/dev/reset-members", { method: "POST" });

      setResetOpen(false);
      setNotice({ message: res.message, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminConfirm
        open={resetOpen}
        title="회원 데이터를 모두 지울까요?"
        message={<span className="d-block text-start small">회원, 사진, 소개, 점수, 이용권, 결제, 환불 기록이 전부 지워지고 되돌릴 수 없어요. 관리자 계정과 설정은 그대로예요. 개발 환경에서만 쓸 수 있어요.</span>}
        confirmText={busy ? "지우는 중…" : "모두 지우기"}
        danger
        busy={busy}
        onConfirm={() => void reset()}
        onClose={() => setResetOpen(false)}
      />
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "처리했어요" : "처리할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <CollapsibleCard
        title="더미 회원 추가"
        icon={<i className="ti ti-flask me-2 text-warning" aria-hidden="true" />}
        storageKey="admin.card.dummy-members"
        className="border-warning"
      >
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
        {status === MEMBER_STATUS.ACTIVE ? (
          <div className="row g-2 align-items-end mt-1">
            <div className="col-12 col-md-4">
              <label className="form-label">소개권 (결제 완료로 만들어요)</label>
              <select className="form-select" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {planCountText(p)}</option>)}
              </select>
            </div>
            <div className="col-12 col-md-4">
              <label className="form-label">가진 선호 조건 개수</label>
              <select className="form-select" value={picks} onChange={(e) => setPicks(e.target.value)}>
                {countOptions(PREF_PICK_LIMIT.MIN, PREF_PICK_LIMIT.MAX)}
              </select>
            </div>
          </div>
        ) : null}
        {process.env.NODE_ENV !== "production" ? (
          <div className="row g-2 mt-1">
            <div className="col-12 col-md-4">
              <button type="button" className="btn btn-outline-danger w-100" disabled={busy} onClick={() => setResetOpen(true)}>
                <i className="ti ti-trash me-1" />회원 데이터 모두 지우기
              </button>
            </div>
          </div>
        ) : null}
        <div className="text-secondary small mt-2">비밀번호는 모두 1234예요. 점수는 1~10점을 랜덤으로 줘요. 사진은 만들지 않아요. 승인 완료는 고른 소개권(결제 완료)과 선호 선택까지 만들어 바로 소개받을 수 있어요.</div>
      </CollapsibleCard>
    </>
  );
}
