"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminAlert, AdminConfirm } from "@/shared/components/admin/AdminModal";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { DEFAULT_PAY_METHOD, PAY_METHOD_LABEL, type PayMethod } from "@/features/payment/domain/payment";
import { FEE_RATE_MAX, SALES_METHODS, rateOn, type FeeRate } from "@/features/payment/domain/sales";
import { PayMethodField } from "@/features/payment/components/PayFields";

/**
 * 수수료율 카드(매출 화면). 결제수단마다 오늘 적용 중인 비율을 보여 주고, [바꾸기]로 "언제부터 몇 %"를 새로 넣는다(지난 매출은 그대로).
 * 아래 [이력]을 펼치면 결제수단별 이력과 지우기 버튼이 보인다.
 * 모바일(375px): 결제수단 3칸이 한 줄(각 칸에 비율), [바꾸기]는 그 아래 전체 폭. 입력 모달은 결제수단 버튼 3개 한 줄, 비율·시작일은 위아래.
 */
export function FeeRateEditor({ rates, today }: { rates: FeeRate[]; today: string }) {
  const router                  = useRouter();
  const [open, setOpen]         = useState(false);
  const [busy, setBusy]         = useState(false);
  const [notice, setNotice]     = useState<{ ok: boolean; message: string } | null>(null);
  const [method, setMethod]     = useState<PayMethod>(DEFAULT_PAY_METHOD);
  const [rate, setRate]         = useState("20");
  const [startsOn, setStartsOn] = useState(today);

  const valid = Number.isInteger(Number(rate)) && rate !== "" && Number(rate) >= 0 && Number(rate) <= FEE_RATE_MAX && /^\d{4}-\d{2}-\d{2}$/.test(startsOn);

  async function call(init: { method: "POST" | "DELETE"; json: unknown }) {
    setBusy(true);
    try {
      const res = await adminRequest("/api/admin/fee-rates", init);
      setOpen(false);
      setNotice({ ok: res.ok, message: res.message });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title"><i className="ti ti-percentage me-1" aria-hidden="true" />수수료율</h3>
      </div>
      <div className="card-body d-flex flex-column gap-3">
        <div className="row g-2">
          {SALES_METHODS.map((m) => (
            <div key={m} className="col-4">
              <div className="border rounded px-2 py-2 text-center h-100">
                <div className="text-secondary small">{PAY_METHOD_LABEL[m]}</div>
                <div className="fw-bold fs-3">{rateOn(rates, m, today)}%</div>
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-outline-primary w-100" style={{ minHeight: "2.5rem" }} onClick={() => { setMethod(DEFAULT_PAY_METHOD); setOpen(true); }}>
          <i className="ti ti-pencil me-1" aria-hidden="true" />수수료율 바꾸기
        </button>
        <details>
          <summary className="text-secondary small">이력 보기</summary>
          <div className="list-group list-group-flush mt-2">
            {rates.map((r) => (
              <div key={r.id} className="list-group-item px-0 d-flex align-items-center gap-2">
                <span className="badge bg-secondary-lt">{PAY_METHOD_LABEL[r.method]}</span>
                <span className="fw-bold">{r.ratePercent}%</span>
                <span className="text-secondary small">{r.startsOn.replaceAll("-", ".")}부터</span>
                <button type="button" className="btn btn-sm btn-ghost-danger ms-auto" style={{ minHeight: "2.5rem" }} disabled={busy} onClick={() => call({ method: "DELETE", json: { id: r.id } })} aria-label={`${PAY_METHOD_LABEL[r.method]} ${r.startsOn} 수수료율 지우기`}>
                  <i className="ti ti-trash" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </details>
        <div className="text-secondary small">받은 금액은 회원이 낸 총액이고, 정산액은 지급 날짜에 적용 중인 비율로 계산해요. 비율을 바꿔도 시작일 전의 매출은 그대로예요.</div>
      </div>

      <AdminAlert open={notice !== null} tone={notice?.ok ? "success" : "danger"} title={notice?.ok ? "저장했어요" : "저장할 수 없어요"} message={notice?.message} onClose={() => setNotice(null)} />
      <AdminConfirm
        open={open}
        title="수수료율 바꾸기"
        message={
          <div className="text-start d-flex flex-column gap-3">
            <PayMethodField value={method} onChange={setMethod} />
            <div>
              <label className="form-label mb-1" htmlFor="fee-rate">수수료율</label>
              <div className="input-group">
                <input id="fee-rate" type="number" inputMode="numeric" min={0} max={FEE_RATE_MAX} className="form-control" value={rate} onChange={(e) => setRate(e.target.value)} />
                <span className="input-group-text">%</span>
              </div>
            </div>
            <div>
              <label className="form-label mb-1" htmlFor="fee-starts">적용 시작일</label>
              <input id="fee-starts" type="date" className="form-control" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} style={{ minHeight: "2.5rem" }} />
              <div className="form-hint mt-1">이날부터 들어온 매출에 이 비율을 써요. 같은 날짜가 이미 있으면 비율만 바뀌어요.</div>
            </div>
          </div>
        }
        confirmText={busy ? "저장 중…" : "저장"}
        busy={busy || !valid}
        onConfirm={() => call({ method: "POST", json: { method, ratePercent: Number(rate), startsOn } })}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
