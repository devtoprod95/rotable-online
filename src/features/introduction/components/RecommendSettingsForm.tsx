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
      <p className="mb-3">
        소개할 사람을 고를 때 <b>위에서부터 차례로</b> 비교해요. 1번이 같으면 2번으로, 2번도 같으면 3번으로 정해요. 위에 있을수록 더 중요하게 봐요.
      </p>

      <div className="list-group mb-3">
        {/* 줄마다 위: 번호·이름·켜기·순서 버튼 / 아래: 설명·예시(모바일에서도 전체 폭으로 읽히게 따로 줄을 둔다) */}
        <div className="list-group-item bg-light">
          <div className="adm-rec-head">
            <span className="badge bg-primary">1</span>
            <div className="adm-rec-title">{RECOMMEND_GATE.label} <span className="badge bg-secondary-lt ms-1">고정</span></div>
          </div>
          <div className="adm-rec-body">
            <div className="adm-rec-desc">{RECOMMEND_GATE.description}</div>
            <div className="adm-rec-example">예) {RECOMMEND_GATE.example}</div>
          </div>
        </div>
        {order.map((key, i) => {
          const item = RECOMMEND_SORTS.find((s) => s.key === key)!;
          const on   = enabled.has(key);

          return (
            <div key={key} className={"list-group-item" + (on ? "" : " text-secondary")}>
              <div className="adm-rec-head">
                <span className={"badge " + (on ? "bg-primary-lt" : "bg-secondary-lt")}>{on ? sortKeys.indexOf(key) + 2 : "-"}</span>
                <div className="adm-rec-title">{item.label}{on ? null : <span className="badge bg-secondary-lt ms-2">안 씀</span>}</div>
                <label className="form-check form-switch mb-0" title={on ? "켜짐" : "꺼짐"}>
                  <input type="checkbox" className="form-check-input" checked={on} disabled={!canEdit} onChange={() => toggle(key)} aria-label={`${item.label} 켜기`} />
                </label>
                {canEdit ? (
                  <div className="btn-group adm-rec-move">
                    <button type="button" className="btn btn-icon" disabled={i === 0} aria-label={`${item.label} 위로`} onClick={() => move(i, -1)}><i className="ti ti-chevron-up" /></button>
                    <button type="button" className="btn btn-icon" disabled={i === order.length - 1} aria-label={`${item.label} 아래로`} onClick={() => move(i, 1)}><i className="ti ti-chevron-down" /></button>
                  </div>
                ) : null}
              </div>
              <div className="adm-rec-body">
                <div className="adm-rec-desc">{key === "recent" ? `최근 ${Number(days) || settings.recentActiveDays}일 안에 들어온 사람을 앞으로. 답이 빨라 매칭이 빨리 돼요.` : item.description}</div>
                {on ? <div className="adm-rec-example">예) {item.example}</div> : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="row g-3">
        <div className="col-12 col-md-6">
          <FormField label="며칠 안에 들어오면 '요즘 접속'으로 볼까요?" hint={`${RECOMMEND_LIMITS.RECENT_DAYS_MIN}~${RECOMMEND_LIMITS.RECENT_DAYS_MAX}일`}>
            <input type="number" className="form-control" min={RECOMMEND_LIMITS.RECENT_DAYS_MIN} max={RECOMMEND_LIMITS.RECENT_DAYS_MAX} value={days} disabled={!canEdit} onChange={(e) => setDays(e.target.value)} />
          </FormField>
        </div>
        <div className="col-12 col-md-6">
          <FormField label="매칭 희망을 1번 받으면 몇 점 줄까요?" hint={`${RECOMMEND_LIMITS.CHOSEN_POINTS_MIN}~${RECOMMEND_LIMITS.CHOSEN_POINTS_MAX}점. 0이면 안 줘요. 바꾸면 그 뒤로 받는 것부터 적용돼요.`}>
            <input type="number" className="form-control" min={RECOMMEND_LIMITS.CHOSEN_POINTS_MIN} max={RECOMMEND_LIMITS.CHOSEN_POINTS_MAX} value={points} disabled={!canEdit} onChange={(e) => setPoints(e.target.value)} />
          </FormField>
        </div>
      </div>

      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "저장했어요" : "확인해 주세요"} message={notice?.message} onClose={() => setNotice(null)} />
    </Section>
  );
}
