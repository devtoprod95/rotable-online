"use client";

import { useState } from "react";
import { adminRequest } from "@/features/admin/lib/admin-fetch";
import { DETAIL_PRICE_MAX, feeText, type DetailOption, type DetailPlatform } from "@/features/marketing/domain/detail-page";

type Draft = Record<string, { list: string; price: string }>;

const toDraft = (options: DetailOption[]): Draft => Object.fromEntries(options.filter((o) => !o.lifetime).map((o) => [o.key, { list: String(o.list ?? 0), price: String(o.price) }]));

/**
 * 판매 플랫폼(프립) 옵션 가격 편집. 정가·판매가를 고쳐 저장하면 marketing_platform_prices 에 반영되고(원본), 상세페이지 기본 틀과 안내·초대 멘트가 새 가격을 읽는다.
 * 정가 0 = 정가 없음(줄 그어 보여 주지 않는다). 이름·설명·구성은 고치지 않는다(코드 FRIP_OPTION_DEFS).
 * 모바일: 옵션마다 이름 한 줄 + 정가·판매가를 나란히. PC: 이름 · 정가 · 판매가 한 줄.
 */
export function DetailPriceEditor({ platform, platformName, options, disabled, onSaved, onError, lifetimePrice, tempLifetime, onTempLifetime }: {
  platform:     DetailPlatform;
  platformName: string;
  options:      DetailOption[];
  disabled:     boolean;
  onSaved:      (options: DetailOption[]) => void;
  onError:      (message: string) => void;
  lifetimePrice:  number;                         // 결제 설정의 평생소개권 가격(원본 ticket_plans.price)
  tempLifetime:   number | null;                  // 이 화면에서만 쓰는 임시 가격. null = 결제 설정 가격
  onTempLifetime: (price: number | null) => void; // 임시 가격 적용(숫자) · 되돌리기(null). 저장하지 않는다
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(options));
  const [saving, setSaving] = useState(false);
  const [tempText, setTempText] = useState(String(tempLifetime ?? lifetimePrice));

  const editable = options.filter((o) => !o.lifetime);
  const changed  = JSON.stringify(draft) !== JSON.stringify(toDraft(options));

  function edit(key: string, field: "list" | "price", value: string) {
    setDraft((d) => ({ ...d, [key]: { ...d[key], [field]: value.replace(/[^0-9]/g, "") } }));
  }

  async function save() {
    const prices = editable.map((o) => ({ key: o.key, list: Number(draft[o.key].list || 0), price: draft[o.key].price === "" ? null : Number(draft[o.key].price) }));

    setSaving(true);
    try {
      const res = await adminRequest<{ options: DetailOption[] }>("/api/admin/detail-prices", { method: "PUT", json: { platform, prices }, fallback: "요청을 처리하지 못했어요." });
      if (!res.ok || res.data === null) {
        onError(res.message);

        return;
      }
      setDraft(toDraft(res.data.options));
      onSaved(res.data.options);
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="card">
      <summary className="card-header" style={{ cursor: "pointer" }}>
        <span className="card-title"><i className="ti ti-coin me-1" aria-hidden="true" />{platformName} 판매 가격</span>
        {changed ? <span className="badge bg-orange-lt ms-2">저장 안 됨</span> : null}
      </summary>
      <div className="card-body d-flex flex-column gap-3">
        <div className="text-secondary small">{platformName} 상품 옵션의 정가·판매가예요. 저장하면 상세페이지 기본 틀과 안내·초대 멘트에 새 가격이 들어가요. 정가를 0으로 두면 정가를 숨겨요. 이벤트 판매가가 0원이면 무료로 표시하고, Basic 이벤트 판매가는 랜딩에도 반영돼요.</div>

        {options.map((o) => {
          const d = draft[o.key];

          return (
            <div key={o.key} className="row g-2 align-items-center">
              <div className="col-12 col-md">
                <div className="fw-bold">{o.name}</div>
                <div className="small text-secondary">{o.body}</div>
              </div>
              {d === undefined ? (
                // 평생소개권: 가격의 원본은 결제 설정. 여기서는 이 상세페이지에만 쓸 임시 가격을 넣는다(저장하지 않는다). 모바일은 입력칸과 버튼이 한 줄 전체 폭
                <div className="col-12 col-md-6">
                  <label className="form-label small mb-1">
                    임시 판매가 {tempLifetime !== null ? <span className="badge bg-orange-lt ms-1">임시 {feeText(tempLifetime)} 적용 중</span> : null}
                  </label>
                  <div className="input-group">
                    <input className="form-control" inputMode="numeric" value={tempText} maxLength={String(DETAIL_PRICE_MAX).length} disabled={disabled} aria-label={`${o.name} 임시 판매가`} onChange={(e) => setTempText(e.target.value.replace(/[^0-9]/g, ""))} />
                    <span className="input-group-text">원</span>
                    <button type="button" className="btn btn-outline-primary" disabled={disabled || tempText === "" || Number(tempText) === (tempLifetime ?? lifetimePrice)} onClick={() => onTempLifetime(Number(tempText))}>적용</button>
                    {tempLifetime !== null ? (
                      <button type="button" className="btn btn-outline-secondary" disabled={disabled} onClick={() => { setTempText(String(lifetimePrice)); onTempLifetime(null); }}>되돌리기</button>
                    ) : null}
                  </div>
                  <div className="form-hint small text-secondary mt-1">결제 설정에 표시되는 가격은 {feeText(lifetimePrice)}입니다. 여기서 바꾼 가격은 이 화면의 그림·글에만 쓰이고 저장되지 않아요(새로고침하면 돌아가요). 계속 쓰려면 결제 관리 → 결제 설정에서 바꿔 주세요.</div>
                </div>
              ) : (
                <>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-1">정가</label>
                    <div className="input-group">
                      <input className="form-control" inputMode="numeric" value={d.list} maxLength={String(DETAIL_PRICE_MAX).length} disabled={disabled || saving} aria-label={`${o.name} 정가`} onChange={(e) => edit(o.key, "list", e.target.value)} />
                      <span className="input-group-text">원</span>
                    </div>
                  </div>
                  <div className="col-6 col-md-3">
                    <label className="form-label small mb-1">판매가{o.group === "event" && d.price !== "" && Number(d.price) === 0 ? " (무료)" : ""}</label>
                    <div className="input-group">
                      <input className="form-control" inputMode="numeric" value={d.price} maxLength={String(DETAIL_PRICE_MAX).length} disabled={disabled || saving} aria-label={`${o.name} 판매가`} onChange={(e) => edit(o.key, "price", e.target.value)} />
                      <span className="input-group-text">원</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}

        <div>
          <button type="button" className="btn btn-primary" disabled={disabled || saving || !changed} onClick={() => void save()}>
            {saving ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" /> : <i className="ti ti-device-floppy me-1" aria-hidden="true" />}가격 저장
          </button>
        </div>
      </div>
    </details>
  );
}
