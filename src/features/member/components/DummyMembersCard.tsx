"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { CollapsibleCard } from "@/shared/components/admin/CollapsibleCard";
import { GENDER_OPTIONS, MEMBER_STATUS, MEMBER_STATUS_LABEL, PREF_PICK_LIMIT, SELECTABLE_MEMBER_STATUSES } from "@/features/member/domain/member-options";
import { adminFetch } from "@/features/admin/lib/admin-fetch";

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
export function DummyMembersCard({ plans }: { plans: { id: number; name: string; profileCount: number }[] }) {
  const router              = useRouter();
  const [count, setCount]   = useState(String(COUNTS[1]));
  const [status, setStatus] = useState(String(MEMBER_STATUS.ACTIVE));
  const [gender, setGender] = useState(String(GENDER_OPTIONS[0].value));
  const [planId, setPlanId]   = useState(String(plans[0]?.id ?? ""));
  const [base, setBase]       = useState(String(PREF_PICK_LIMIT.DEFAULT));
  const [extra, setExtra]     = useState("0");
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice] = useState<{ message: string; ok: boolean } | null>(null);

  /** 기본 개수를 바꾸면 합이 최대(6)를 넘지 않게 추가 개수를 줄인다. */
  function changeBase(value: string) {
    setBase(value);
    setExtra((current) => String(Math.min(Number(current), PREF_PICK_LIMIT.MAX - Number(value))));
  }

  async function create() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/dev/dummy-members", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ count: Number(count), status, gender, planId: Number(planId), basePicks: Number(base), extraPicks: Number(extra) }),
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
    <>
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "만들었어요" : "만들 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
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
              <label className="form-label">이용권 (결제 완료로 만들어요)</label>
              <select className="form-select" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · 소개 {p.profileCount}명</option>)}
              </select>
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label">선호 조건 기본 개수</label>
              <select className="form-select" value={base} onChange={(e) => changeBase(e.target.value)}>
                {countOptions(PREF_PICK_LIMIT.MIN, PREF_PICK_LIMIT.MAX)}
              </select>
            </div>
            <div className="col-6 col-md-4">
              <label className="form-label">선호 조건 추가 개수 (이용권과 함께 산 것)</label>
              <select className="form-select" value={extra} onChange={(e) => setExtra(e.target.value)}>
                {countOptions(0, PREF_PICK_LIMIT.MAX - Number(base))}
              </select>
            </div>
          </div>
        ) : null}
        <div className="text-secondary small mt-2">비밀번호는 모두 1234예요. 점수는 1~10점을 랜덤으로 줘요. 사진은 만들지 않아요. 승인 완료는 고른 이용권(결제 완료)과 선호 선택까지 만들어 바로 소개받을 수 있어요.</div>
      </CollapsibleCard>
    </>
  );
}
