"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/components/admin/AdminModal";
import { FormField, Section } from "@/components/admin/ui";
import { PAYMENT_LIMITS } from "@/domain/payment";
import { adminFetch } from "@/lib/admin-fetch";
import type { PaymentSettings, PlanRow } from "@/server/repositories/payment";

/** 결제 설정: 이용권·매칭권 가격(안내용), 입금 계좌, 프립 링크. 가격 0 은 "아직 정하지 않음"이라 계좌이체 안내를 보여 주지 않는다. */
export function PaymentSettingsForm({ settings, plans }: { settings: PaymentSettings; plans: PlanRow[] }) {
  const router                = useRouter();
  const [matchPrice, setMatch] = useState(String(settings.matchTicketPrice));
  const [pickPrice, setPick]  = useState(String(settings.prefPickPrice));
  const [openEvent, setEvent] = useState(settings.openEventEnabled);
  const [prices, setPrices]   = useState<Record<number, string>>(Object.fromEntries(plans.map((p) => [p.id, String(p.price)])));
  const [bankName, setBank]   = useState(settings.bankName);
  const [account, setAccount] = useState(settings.bankAccount);
  const [holder, setHolder]   = useState(settings.bankHolder);
  const [fripUrl, setFripUrl] = useState(settings.fripUrl);
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  async function save() {
    setBusy(true);

    try {
      const res  = await adminFetch("/api/admin/payment-settings", {
        method:  "PUT",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          matchTicketPrice: Number(matchPrice),
          prefPickPrice:    Number(pickPrice),
          openEventEnabled: openEvent,
          bankName,
          bankAccount:      account,
          bankHolder:       holder,
          fripUrl,
          plans:            plans.map((p) => ({ id: p.id, price: Number(prices[p.id]) })),
        }),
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
      title="결제 설정"
      icon="settings"
      footer={
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? "저장 중…" : "저장"}
        </button>
      }
    >
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "저장했어요" : "저장할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />

      <div className="mb-3">
        <label className="form-check form-switch">
          <input type="checkbox" className="form-check-input" checked={openEvent} onChange={(e) => setEvent(e.target.checked)} />
          <span className="form-check-label fw-bold">오픈 기념 이벤트 기본값</span>
        </label>
        <small className="form-hint">
          회원별로 승인 화면에서 적용 여부를 정해요. 여기서는 승인 화면 스위치의 처음 값만 정해요. 적용하면 {plans[0]?.name ?? "첫"} 이용권(선호 조건 기본 개수 포함)을 0원 결제 완료로 지급해요(최초 1회).
        </small>
      </div>

      <div className="row">
        {plans.map((plan) => (
          <div key={plan.id} className="col-12 col-md-4">
            <FormField label={`${plan.name} 이용권 가격 (소개 ${plan.profileCount}명)`} hint="원 단위. 0 이면 회원이 구매할 수 없어요.">
              <input type="number" min={0} max={PAYMENT_LIMITS.PRICE_MAX} className="form-control" value={prices[plan.id]} onChange={(e) => setPrices((p) => ({ ...p, [plan.id]: e.target.value }))} />
            </FormField>
          </div>
        ))}
      </div>
      <div className="row">
        <div className="col-12 col-md-3">
          <FormField label="매칭권 가격" hint="원 단위. 0 이면 회원이 구매할 수 없어요.">
            <input type="number" min={0} max={PAYMENT_LIMITS.PRICE_MAX} className="form-control" value={matchPrice} onChange={(e) => setMatch(e.target.value)} />
          </FormField>
        </div>
        <div className="col-12 col-md-3">
          <FormField label="선호 조건 1개 추가" hint="원 단위. 기본 개수를 넘어 1개 더 고를 때의 가격이에요.">
            <input type="number" min={0} max={PAYMENT_LIMITS.PRICE_MAX} className="form-control" value={pickPrice} onChange={(e) => setPick(e.target.value)} />
          </FormField>
        </div>
        <div className="col-12 col-md-2">
          <FormField label="은행">
            <input className="form-control" maxLength={PAYMENT_LIMITS.BANK_NAME_MAX} value={bankName} onChange={(e) => setBank(e.target.value)} />
          </FormField>
        </div>
        <div className="col-12 col-md-2">
          <FormField label="계좌번호">
            <input className="form-control" maxLength={PAYMENT_LIMITS.BANK_ACCOUNT_MAX} value={account} onChange={(e) => setAccount(e.target.value)} />
          </FormField>
        </div>
        <div className="col-12 col-md-2">
          <FormField label="예금주">
            <input className="form-control" maxLength={PAYMENT_LIMITS.BANK_HOLDER_MAX} value={holder} onChange={(e) => setHolder(e.target.value)} />
          </FormField>
        </div>
      </div>
      <div className="border-top pt-3 mt-2">
        <FormField label="프립 구매 링크" hint="https:// 로 시작하는 주소. 이용권·매칭권 구매 화면의 [프립으로 구매]가 새 창으로 이 주소를 열어요. 프립의 가격·옵션은 프립 사이트 기준이에요. 회원이 구매하고 카카오톡으로 리뷰를 인증하면 회원 상세의 지급(명목 ‘프립 구매’)으로 이용권·매칭권을 주세요. 비우면 프립 버튼이 보이지 않아요.">
          <input type="url" className="form-control" maxLength={PAYMENT_LIMITS.FRIP_URL_MAX} value={fripUrl} onChange={(e) => setFripUrl(e.target.value)} />
        </FormField>
      </div>
    </Section>
  );
}
