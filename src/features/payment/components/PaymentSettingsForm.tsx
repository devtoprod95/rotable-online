"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert } from "@/shared/components/admin/AdminModal";
import { CollapsibleCard } from "@/shared/components/admin/CollapsibleCard";
import { FormField } from "@/shared/components/admin/ui";
import { PAYMENT_LIMITS } from "@/features/payment/domain/payment";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import type { PaymentSettings, PlanRow } from "@/features/payment/server/repository";

/** 결제 설정: 소개권·매칭권 가격(안내용), 입금 계좌, 프립 링크. 가격 0 은 "아직 정하지 않음"이라 계좌이체 안내를 보여 주지 않는다. */
export function PaymentSettingsForm({ settings, plans }: { settings: PaymentSettings; plans: PlanRow[] }) {
  const router                = useRouter();
  // 입력 칸 값(모두 문자열로 두고 보낼 때 숫자로 바꾼다). 소개권 가격은 소개권 id 별로 따로 둔다.
  const [form, setForm]     = useState({
    matchPrice: String(settings.matchTicketPrice),
    pickPrice:  String(settings.prefPickPrice),
    bankName:   settings.bankName,
    account:    settings.bankAccount,
    holder:     settings.bankHolder,
    fripUrl:    settings.fripUrl,
  });
  const [prices, setPrices] = useState<Record<number, string>>(Object.fromEntries(plans.map((p) => [p.id, String(p.price)])));
  const { matchPrice, pickPrice, bankName, account, holder, fripUrl } = form;
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const [busy, setBusy]       = useState(false);
  const [notice, setNotice]   = useState<{ message: string; ok: boolean } | null>(null);

  async function save() {
    setBusy(true);

    try {
      const res = await adminRequest("/api/admin/payment-settings", {
        method:  "PUT",
        json:    {
          matchTicketPrice: Number(matchPrice),
          prefPickPrice:    Number(pickPrice),
          bankName,
          bankAccount:      account,
          bankHolder:       holder,
          fripUrl,
          plans:            plans.map((p) => ({ id: p.id, price: Number(prices[p.id]) })),
        },
      });

      setNotice({ message: res.message, ok: res.ok });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <CollapsibleCard title="결제 설정" icon={<i className="ti ti-settings me-2 text-primary" aria-hidden="true" />} storageKey="admin.card.payment-settings" defaultExpanded>
      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "저장했어요" : "저장할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />

      <div className="row">
        {plans.map((plan) => (
          <div key={plan.id} className="col-12 col-md-4">
            <FormField
              label={plan.unlimited ? `${plan.name} 가격 (소개 횟수 제한 없음)` : `${plan.name} 소개권 가격 (소개 ${plan.profileCount}명)`}
              hint={plan.unlimited ? "원 단위. 소개권 화면·랜딩·상세페이지·멘트의 참가비에 같이 쓰여요." : "원 단위. 0 이면 회원이 구매할 수 없어요."}
            >
              <input type="number" min={0} max={PAYMENT_LIMITS.PRICE_MAX} className="form-control" value={prices[plan.id]} onChange={(e) => setPrices((p) => ({ ...p, [plan.id]: e.target.value }))} />
            </FormField>
          </div>
        ))}
      </div>
      <div className="row">
        <div className="col-12 col-md-3">
          <FormField label="매칭권 가격" hint="원 단위. 0 이면 회원이 구매할 수 없어요.">
            <input type="number" min={0} max={PAYMENT_LIMITS.PRICE_MAX} className="form-control" value={matchPrice} onChange={set("matchPrice")} />
          </FormField>
        </div>
        <div className="col-12 col-md-3">
          <FormField label="선호 조건 1개 추가" hint="원 단위. 소개권과 따로 사는 선호 조건 1개 가격이에요. 결제를 확인하면 지급 → 선호 조건에서 개수를 바꿔 주세요. 0 이면 구매 안내를 숨겨요.">
            <input type="number" min={0} max={PAYMENT_LIMITS.PRICE_MAX} className="form-control" value={pickPrice} onChange={set("pickPrice")} />
          </FormField>
        </div>
        <div className="col-12 col-md-2">
          <FormField label="은행">
            <input className="form-control" maxLength={PAYMENT_LIMITS.BANK_NAME_MAX} value={bankName} onChange={set("bankName")} />
          </FormField>
        </div>
        <div className="col-12 col-md-2">
          <FormField label="계좌번호">
            <input className="form-control" maxLength={PAYMENT_LIMITS.BANK_ACCOUNT_MAX} value={account} onChange={set("account")} />
          </FormField>
        </div>
        <div className="col-12 col-md-2">
          <FormField label="예금주">
            <input className="form-control" maxLength={PAYMENT_LIMITS.BANK_HOLDER_MAX} value={holder} onChange={set("holder")} />
          </FormField>
        </div>
      </div>
      <div className="border-top pt-3 mt-2">
        <FormField label="프립 구매 링크" hint="https:// 로 시작하는 주소. 소개권·매칭권 구매 화면의 [프립으로 구매]가 새 창으로 이 주소를 열어요. 프립의 가격·옵션은 프립 사이트 기준이에요. 회원이 구매하고 카카오톡으로 리뷰를 인증하면 회원 상세의 지급(명목 ‘프립 구매’)으로 소개권·매칭권을 주세요. 비우면 프립 버튼이 보이지 않아요.">
          <input type="url" className="form-control" maxLength={PAYMENT_LIMITS.FRIP_URL_MAX} value={fripUrl} onChange={set("fripUrl")} />
        </FormField>
      </div>
      <div className="border-top pt-3 mt-3">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>
    </CollapsibleCard>
  );
}
