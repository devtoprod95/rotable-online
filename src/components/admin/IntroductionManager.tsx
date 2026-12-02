"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/components/admin/AdminModal";
import { Section } from "@/components/admin/ui";
import { INTRO_RESPONSE, type IntroResponse } from "@/domain/payment";
import { adminFetch } from "@/lib/admin-fetch";
import type { AdminIntroduction, IntroCandidate } from "@/server/repositories/introduction";
import type { Quota } from "@/server/repositories/payment";

const RESPONSE_LABEL: Record<IntroResponse, { label: string; color: string }> = {
  [INTRO_RESPONSE.NONE]: { label: "답 대기", color: "bg-yellow-lt" },
  [INTRO_RESPONSE.OK]:   { label: "OK",      color: "bg-green-lt" },
  [INTRO_RESPONSE.PASS]: { label: "패스",    color: "bg-secondary-lt" },
};

/**
 * 회원 상세의 소개 관리(승인된 회원). 이용권의 남은 소개 수를 보여 주고, 이성 후보 중에서 골라 소개한다.
 * 소개할 때마다 소개 수가 하나씩 줄고, 남은 수가 0 이면 서버가 막는다.
 */
export function IntroductionManager({
  memberId,
  quota,
  introductions,
  candidates,
  year,
  canIntroduce,
}: {
  memberId:      number;
  quota:         Quota;
  introductions: AdminIntroduction[];
  candidates:    IntroCandidate[];
  year:          number;
  canIntroduce:  boolean;
}) {
  const router                = useRouter();
  const [target, setTarget]   = useState<IntroCandidate | null>(null);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  async function introduce() {
    if (target === null) {
      return;
    }

    setBusy(true);

    try {
      const res  = await adminFetch(`/api/admin/members/${memberId}/introductions`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ targetId: target.id }),
      });
      const json = await res.json().catch(() => null);

      setTarget(null);
      setNotice({ message: json?.message ?? `서버에서 오류가 났어요. (${res.status})`, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } catch {
      setTarget(null);
      setNotice({ message: "연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.", ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="소개 관리" icon="heart-handshake">
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "소개했어요" : "소개할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <AdminConfirm
        open={target !== null}
        title={`${target?.name ?? ""}님을 소개할까요?`}
        message="소개하면 이용권의 남은 소개 수가 1 줄어요."
        confirmText={busy ? "처리 중…" : "소개하기"}
        busy={busy}
        onConfirm={introduce}
        onClose={() => setTarget(null)}
      />

      <div className="d-flex flex-wrap gap-2 mb-3">
        <span className="badge bg-blue-lt">받을 수 있는 수 {quota.granted}</span>
        <span className="badge bg-secondary-lt">받은 수 {quota.used}</span>
        <span className={"badge " + (quota.remaining > 0 ? "bg-green-lt" : "bg-red-lt")}>남은 수 {quota.remaining}</span>
      </div>
      {quota.remaining === 0 ? <p className="text-secondary">남은 소개 수가 없어요. 회원이 이용권을 결제하고 입금을 확인하면 소개할 수 있어요.</p> : null}

      <div className="text-secondary small mb-1">소개한 분</div>
      {introductions.length === 0 ? (
        <div className="text-secondary mb-3">아직 소개한 분이 없어요.</div>
      ) : (
        <div className="table-responsive mb-3">
          <table className="table table-vcenter">
            <tbody>
              {introductions.map((i) => (
                <tr key={i.id}>
                  <td className="fw-bold">{i.name}</td>
                  <td className="text-secondary">{year - i.birthYear}세 · {i.region}</td>
                  <td><span className={`badge ${RESPONSE_LABEL[i.response].color}`}>{RESPONSE_LABEL[i.response].label}</span></td>
                  <td className="text-secondary">{i.createdAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canIntroduce ? (
        <>
          <div className="text-secondary small mb-1">소개할 수 있는 이성 회원 (승인 완료, 아직 소개하지 않은 분)</div>
          {candidates.length === 0 ? (
            <div className="text-secondary">소개할 수 있는 분이 없어요.</div>
          ) : (
            <div className="table-responsive">
              <table className="table table-vcenter">
                <tbody>
                  {candidates.map((c) => (
                    <tr key={c.id}>
                      <td className="fw-bold">{c.name}</td>
                      <td className="text-secondary">{year - c.birthYear}세 · {c.height}cm · {c.region} · {c.job}</td>
                      <td className="text-end">
                        <button type="button" className="btn btn-sm btn-primary" disabled={quota.remaining === 0} onClick={() => setTarget(c)}>소개하기</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </Section>
  );
}
