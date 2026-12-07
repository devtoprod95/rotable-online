"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { FormField, Section } from "@/shared/components/admin/ui";
import { adminFetch } from "@/features/admin/lib/admin-fetch";
import {
  RECOMMEND_GATE,
  RECOMMEND_LIMITS,
  RECOMMEND_SORTS,
  describeRecommendOrder,
  type RecommendSettings,
  type RecommendSortKey,
} from "@/features/introduction/domain/recommend-settings";

/**
 * 추천 설정. 정렬 기준을 위·아래로 옮겨 우선순위를 정하고, 켜고 끈다. 최고관리자만 고칠 수 있고(canEdit), 다른 관리자는 보기만 한다.
 * 맨 위의 "받는 회원의 중요 조건 충족"은 고정이라 옮기거나 끌 수 없다. 저장 전에도 위 문장이 바뀐 순서로 미리 보인다.
 */
export function RecommendSettingsForm({ settings, canEdit }: { settings: RecommendSettings; canEdit: boolean }) {
  const router                = useRouter();
  const [order, setOrder]     = useState<RecommendSortKey[]>([...settings.sortKeys, ...RECOMMEND_SORTS.map((s) => s.key).filter((k) => !settings.sortKeys.includes(k))]); // 켠 것 먼저, 끈 것은 뒤에
  const [enabled, setEnabled] = useState<Set<RecommendSortKey>>(new Set(settings.sortKeys));
  const [days, setDays]       = useState(String(settings.recentActiveDays));
  const [points, setPoints]   = useState(String(settings.chosenPoints));
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  const sortKeys = order.filter((key) => enabled.has(key));
  const preview  = describeRecommendOrder({ sortKeys, recentActiveDays: Number(days) || settings.recentActiveDays, chosenPoints: Number(points) });

  function move(index: number, by: -1 | 1) {
    const next = [...order];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setOrder(next);
  }

  function toggle(key: RecommendSortKey) {
    const next = new Set(enabled);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    setEnabled(next);
  }

  async function save() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/recommend-settings", {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ sortKeys, recentActiveDays: Number(days), chosenPoints: Number(points) }),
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
    <Section
      title="추천 순서"
      icon="arrows-sort"
      footer={canEdit ? (
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? "저장 중…" : "저장"}
        </button>
      ) : <span className="text-secondary small">최고관리자만 바꿀 수 있어요.</span>}
    >
      <div className="alert alert-info mb-3" role="note">
        <div className="fw-bold mb-1">지금 순서</div>
        {preview}
      </div>

      <div className="list-group mb-4">
        <div className="list-group-item d-flex align-items-center gap-3 bg-light">
          <span className="badge bg-primary">고정</span>
          <div className="flex-fill">
            <div className="fw-bold">{RECOMMEND_GATE.label}</div>
            <div className="text-secondary small">{RECOMMEND_GATE.description}</div>
          </div>
        </div>
        {order.map((key, i) => {
          const item = RECOMMEND_SORTS.find((s) => s.key === key)!;
          const on   = enabled.has(key);

          return (
            <div key={key} className={"list-group-item d-flex align-items-center gap-3" + (on ? "" : " text-secondary")}>
              <label className="form-check form-switch mb-0">
                <input type="checkbox" className="form-check-input" checked={on} disabled={!canEdit} onChange={() => toggle(key)} aria-label={`${item.label} 켜기`} />
              </label>
              <div className="flex-fill">
                <div className="fw-bold">{item.label}{on ? null : <span className="badge bg-secondary-lt ms-2">꺼짐</span>}</div>
                <div className="small text-secondary">{item.description}</div>
              </div>
              {canEdit ? (
                <div className="btn-group btn-group-sm">
                  <button type="button" className="btn btn-icon" disabled={i === 0} aria-label={`${item.label} 위로`} onClick={() => move(i, -1)}><i className="ti ti-chevron-up" /></button>
                  <button type="button" className="btn btn-icon" disabled={i === order.length - 1} aria-label={`${item.label} 아래로`} onClick={() => move(i, 1)}><i className="ti ti-chevron-down" /></button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="row g-3">
        <div className="col-12 col-md-6">
          <FormField label="최근 접속으로 보는 기간(일)" hint={`${RECOMMEND_LIMITS.RECENT_DAYS_MIN}~${RECOMMEND_LIMITS.RECENT_DAYS_MAX}일. 이 기간 안에 접속한 후보에게 "최근 접속" 표시가 붙고, 정렬에 써요.`}>
            <input type="number" className="form-control" min={RECOMMEND_LIMITS.RECENT_DAYS_MIN} max={RECOMMEND_LIMITS.RECENT_DAYS_MAX} value={days} disabled={!canEdit} onChange={(e) => setDays(e.target.value)} />
          </FormField>
        </div>
        <div className="col-12 col-md-6">
          <FormField label="매칭 희망을 받을 때 쌓는 점수" hint={`${RECOMMEND_LIMITS.CHOSEN_POINTS_MIN}~${RECOMMEND_LIMITS.CHOSEN_POINTS_MAX}점(0 = 쌓지 않음). 바꾸면 그 뒤로 받는 매칭 희망부터 적용되고, 이미 쌓인 점수는 그대로예요.`}>
            <input type="number" className="form-control" min={RECOMMEND_LIMITS.CHOSEN_POINTS_MIN} max={RECOMMEND_LIMITS.CHOSEN_POINTS_MAX} value={points} disabled={!canEdit} onChange={(e) => setPoints(e.target.value)} />
          </FormField>
        </div>
      </div>

      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "저장했어요" : "확인해 주세요"} message={notice?.message} onClose={() => setNotice(null)} />
    </Section>
  );
}
