"use client";

import { useState } from "react";
import { GrantForm, type GrantPlan } from "@/features/payment/components/GrantForm";
import { GrantHistory } from "@/features/payment/components/GrantHistory";
import { HeldTickets, type HeldTicket } from "@/features/payment/components/HeldTickets";
import { MemberIntroductionButton } from "@/features/introduction/components/MemberIntroductionButton";
import { Section } from "@/shared/components/admin/ui";
import { koreanAge } from "@/features/member/domain/member-options";
import { ADMIN_AUTO_PASS_LABEL, INTRO_RESPONSE, INTRO_RESPONSE_LABEL, INTRO_RETURN_LABEL, formatRemaining, type IntroResponse } from "@/features/payment/domain/payment";
import { formatDateTime } from "@/shared/lib/format-date";
import type { AdminIntroduction } from "@/features/introduction/server/repository";
import type { PurchaseRow, MatchTicketBalance, Quota } from "@/features/payment/server/repository";

const RESPONSE_LABEL: Record<IntroResponse, { label: string; color: string }> = {
  [INTRO_RESPONSE.NONE]: { label: INTRO_RESPONSE_LABEL[INTRO_RESPONSE.NONE], color: "bg-yellow-lt" },
  [INTRO_RESPONSE.OK]:   { label: INTRO_RESPONSE_LABEL[INTRO_RESPONSE.OK],   color: "bg-green-lt" },
  [INTRO_RESPONSE.PASS]: { label: INTRO_RESPONSE_LABEL[INTRO_RESPONSE.PASS], color: "bg-secondary-lt" },
};

/**
 * 회원 상세의 소개·소개권 관리(승인된 회원). 남은 소개 수·보유 매칭권, 소개한 분, 소개권·매칭권 지급을 한곳에서 본다.
 * 상대를 고르는 화면은 회원 목록과 같은 [소개하기] 버튼(MemberIntroductionButton)으로 따로 연다. 회원이 고른 중요 선호 조건은 그 화면 맨 위에 보인다.
 */
export function IntroductionManager({
  memberId,
  quota,
  introductions,
  year,
  canIntroduce,
  canOpenPicker,
  memberName,
  balance,
  grants,
  plans,
  canGrant,
  picks,
  tickets,
}: {
  memberId:      number;
  quota:         Quota;
  introductions: AdminIntroduction[];
  year:          number;
  canIntroduce:  boolean;
  canOpenPicker: boolean; // 승인 완료이고 매칭권 미구매로 묶이지 않았을 때만 소개할 수 있다
  memberName:    string;
  balance:       MatchTicketBalance;
  grants:        PurchaseRow[];
  plans:         GrantPlan[];
  canGrant:      boolean; // 결제 관리 권한이 있을 때만 지급 폼을 보여 준다
  picks:         number;  // 회원이 가진 선호 조건 개수(지급 폼의 "선호 조건" 탭 처음 값)
  tickets:       HeldTicket[]; // 가진 소개권(쓰는 순서대로 보여 주고, 결제 관리 권한이면 반환할 수 있다)
}) {
  const [tab, setTab] = useState<"intro" | "grant">("intro");

  const tabs = [
    { key: "intro", label: "소개", icon: "heart-handshake", show: true },
    { key: "grant", label: "지급", icon: "gift",            show: canGrant },
  ].filter((t) => t.show);

  return (
    <Section title="소개 · 소개권 관리" icon="heart-handshake">

      <div className="row g-2 mb-3">
        {[
          { label: "받을 수 있는 수", value: quota.unlimited ? "무제한" : quota.granted, note: quota.unlimited ? "평생소개권" : "" },
          { label: "받은 수",         value: quota.used,         note: "" },
          { label: "남은 수",         value: quota.unlimited ? formatRemaining(quota.remaining) : quota.remaining, note: "", tone: quota.remaining > 0 ? "text-green" : "text-red" },
          { label: "보유 매칭권",     value: balance.remaining,  note: `지급 ${balance.granted} · 사용 ${balance.used}` },
        ].map((item) => (
          <div key={item.label} className="col-6 col-md-3">
            <div className="border rounded p-2 h-100 text-center">
              <div className="text-secondary small">{item.label}</div>
              <div className={`h2 mb-0 ${item.tone ?? ""}`}>{item.value}</div>
              <div className="text-secondary small" style={{ minHeight: "1.25rem" }}>{item.note}</div>
            </div>
          </div>
        ))}
      </div>

      <HeldTickets tickets={tickets} canRevoke={canGrant} />

      <ul className="nav nav-tabs mb-3" role="tablist">
        {tabs.map((t) => (
          <li key={t.key} className="nav-item" role="presentation">
            <button type="button" role="tab" aria-selected={tab === t.key} className={`nav-link${tab === t.key ? " active" : ""}`} onClick={() => setTab(t.key as "intro" | "grant")}>
              <i className={`ti ti-${t.icon} me-1`} aria-hidden="true" />{t.label}
            </button>
          </li>
        ))}
      </ul>

      {tab === "intro" ? (
        <>
          {canIntroduce && canOpenPicker ? (
            <div className="adm-intro-cta mb-3">
              <MemberIntroductionButton memberId={memberId} memberName={memberName} />
            </div>
          ) : null}
          {quota.remaining === 0 ? <p className="text-secondary">남은 소개 수가 없어요. 회원이 소개권을 구매하면 확인해서 지급하면 소개할 수 있어요.</p> : null}
          {introductions.length === 0 ? (
            <div className="text-secondary">아직 소개한 분이 없어요.</div>
          ) : (
            <div className="list-group list-group-flush">
              {introductions.map((i) => (
                <div key={i.id} className="list-group-item px-0 d-flex flex-wrap align-items-center gap-1 gap-md-3">
                  <div className="d-flex align-items-center gap-2 flex-fill" style={{ minWidth: 0 }}>
                    <span className="fw-bold text-truncate">{i.name}</span>
                    <span className="text-secondary small text-nowrap">{koreanAge(year, i.birthYear)}세 · {i.region}</span>
                  </div>
                  <div className="d-flex align-items-center gap-2 ms-auto">
                    <span className={`badge ${RESPONSE_LABEL[i.response].color}`}>{i.autoPass ? ADMIN_AUTO_PASS_LABEL : RESPONSE_LABEL[i.response].label}</span>
                    {i.returned ? <span className="badge bg-purple-lt" title="소개 수 1회를 돌려줬어요">반환 · {INTRO_RETURN_LABEL[i.returned]}</span> : null}
                    <span className="text-secondary small text-nowrap">{formatDateTime(i.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}

      {tab === "grant" && canGrant ? (
        <div className="row g-4">
          <div className="col-12 col-lg-5">
            <GrantForm plans={plans} memberIds={[memberId]} picks={picks} matchHeld={balance.remaining} />
          </div>
          <div className="col-12 col-lg-7">
            <div className="text-secondary small mb-1">지급 내역</div>
            <GrantHistory grants={grants} />
          </div>
        </div>
      ) : null}
    </Section>
  );
}
