"use client";

import { useState } from "react";
import { PurchaseGuide, type BankInfo } from "@/features/payment/components/PurchaseGuide";
import { formatPrice } from "@/features/payment/domain/payment";

interface Plan {
  id:           number;
  name:         string;
  profileCount: number;
  price:        number; // 이용권 가격(계좌이체). 0 이면 아직 정하지 않아 보여 주지 않는다
}

/**
 * 이용권 구매 안내. 이용권을 고르고 선호 조건 추가 개수를 정한 뒤, 맨 아래 [계좌이체] [프립] 버튼으로 구매 과정을 안내받는다(PurchaseGuide).
 * 주문은 만들지 않고, 운영진이 오픈채팅에서 확인해 이용권을 지급한다. 기본 개수(base)는 이용권에 포함되고, 1개 추가마다 pickPrice 가 더해진다(최대 base + room 개).
 * 프립의 가격은 프립 사이트에 적혀 있다.
 */
export function PlanPurchase({
  plans,
  base,
  room,
  pickPrice,
  bank,
  fripUrl,
}: {
  plans:     Plan[];
  base:      number;   // 이용권에 포함된 선호 조건 기본 개수
  room:      number;   // 더 추가할 수 있는 개수(최대 개수 - 기본 개수)
  pickPrice: number;   // 선호 조건 1개 추가 가격. 0 이면 추가할 수 없다
  bank:      BankInfo;
  fripUrl:   string;   // 프립 구매 링크. 빈 문자열이면 프립 버튼을 보여 주지 않는다
}) {
  const sellable          = fripUrl !== "" ? plans : plans.filter((p) => p.price > 0); // 프립은 가격을 프립 사이트가 정하므로 가격이 없어도 고를 수 있다
  const [planId, setPlan] = useState<number | null>(sellable[0]?.id ?? null);
  const [extra, setExtra] = useState(0);
  const plan              = plans.find((p) => p.id === planId);
  const canAdd            = pickPrice > 0 && room > 0;
  const total             = plan ? plan.price + pickPrice * extra : 0;

  if (sellable.length === 0) {
    return <p className="card-soft rounded-3xl bg-white p-5 text-center text-sm text-zinc-400">가격을 준비하고 있어요</p>;
  }

  return (
    <section className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">이용권 구매</h2>

      <div role="radiogroup" aria-label="이용권" className="flex flex-col gap-2">
        {sellable.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={p.id === planId}
            onClick={() => setPlan(p.id)}
            className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left transition ${p.id === planId ? "border-brand-400 bg-brand-50" : "border-zinc-200 bg-white"}`}
          >
            <span className="flex flex-col">
              <span className="text-base font-extrabold text-brand-700">{p.name}</span>
              <span className="text-xs text-zinc-500">프로필 {p.profileCount}명 소개 · 선호 조건 {base}개 포함</span>
            </span>
            <span className="text-sm font-bold text-zinc-900">{p.price > 0 ? formatPrice(p.price) : "프립 가격 기준"}</span>
          </button>
        ))}
      </div>

      {canAdd ? (
        <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3">
          <span className="flex flex-col">
            <span className="text-sm font-semibold text-zinc-700">선호 조건 추가</span>
            <span className="text-xs text-zinc-500">1개당 {formatPrice(pickPrice)} · 최대 {base + room}개까지</span>
          </span>
          <span className="flex items-center gap-3">
            <button type="button" onClick={() => setExtra(Math.max(0, extra - 1))} disabled={extra <= 0} aria-label="하나 줄이기" className="size-8 rounded-full bg-white text-lg font-bold text-brand-600 disabled:opacity-40">−</button>
            <span className="w-6 text-center text-lg font-extrabold text-zinc-900">{extra}</span>
            <button type="button" onClick={() => setExtra(Math.min(room, extra + 1))} disabled={extra >= room} aria-label="하나 늘리기" className="size-8 rounded-full bg-white text-lg font-bold text-brand-600 disabled:opacity-40">+</button>
          </span>
        </div>
      ) : null}

      {plan !== undefined ? (
        <div className="flex flex-col gap-2">
          <p className="text-center text-sm text-zinc-600">
            {plan.name} · 선호 조건 {base + extra}개 · 결제 방법을 골라 주세요
          </p>
          <PurchaseGuide
            product={`이용권 ${plan.name} (소개 ${plan.profileCount}명, 선호 조건 ${base + extra}개)`}
            amount={total}
            bank={bank}
            fripUrl={fripUrl}
          />
        </div>
      ) : null}
    </section>
  );
}
