"use client";

import { useState } from "react";
import { PurchaseGuide, type BankInfo } from "@/features/payment/components/PurchaseGuide";
import { formatPrice, planCountText } from "@/features/payment/domain/payment";

interface Plan {
  id:           number;
  name:         string;
  profileCount: number;
  price:        number;  // 소개권 가격(계좌이체). 0 이면 아직 정하지 않아 보여 주지 않는다. 평생소개권은 OPEN_EVENT.price 를 넘겨받는다
  unlimited:    boolean; // 평생소개권(소개 횟수 제한 없음, 한 계정에 한 번)
}

/**
 * 소개권 구매 안내. 소개권을 고른 뒤 맨 아래 [계좌이체] [프립] 버튼으로 구매 과정을 안내받는다(PurchaseGuide).
 * 주문은 만들지 않고, 운영진이 오픈채팅에서 확인해 소개권을 지급한다. 선호 조건 추가는 소개권과 따로 PrefPickPurchase 에서 산다.
 * 프립의 가격은 프립 사이트에 적혀 있다.
 */
export function PlanPurchase({ plans, bank, fripUrl }: { plans: Plan[]; bank: BankInfo; fripUrl: string }) {
  const sellable          = fripUrl !== "" ? plans : plans.filter((p) => p.price > 0); // 프립은 가격을 프립 사이트가 정하므로 가격이 없어도 고를 수 있다
  const [planId, setPlan] = useState<number | null>(sellable[0]?.id ?? null);
  const plan              = plans.find((p) => p.id === planId);

  if (sellable.length === 0) {
    return <p className="card-soft rounded-3xl bg-white p-5 text-center text-sm text-zinc-500">가격을 준비하고 있어요</p>;
  }

  return (
    <section className="card-soft flex flex-col gap-4 rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">소개권 구매</h2>

      <div role="radiogroup" aria-label="소개권" className="flex flex-col gap-2">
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
              <span className="text-xs text-zinc-600">{p.unlimited ? "소개 횟수 제한 없음 · 한 계정에 한 번" : `프로필 ${p.profileCount}명 소개`}</span>
            </span>
            <span className="text-sm font-bold text-zinc-900">{p.price > 0 ? formatPrice(p.price) : "프립 가격 기준"}</span>
          </button>
        ))}
      </div>

      {plan !== undefined ? (
        <div className="flex flex-col gap-2">
          <p className="text-center text-sm text-zinc-700">{plan.name} · 결제 방법을 골라 주세요</p>
          <PurchaseGuide product={`소개권 ${plan.name} (${planCountText(plan)})`} amount={plan.price} bank={bank} fripUrl={fripUrl} />
        </div>
      ) : null}
    </section>
  );
}

/**
 * 선호 조건 추가 구매 안내. 소개권과 따로 사고, 산 개수는 계속 쓴다(지급 payment_purchases kind=pick 에서 계산).
 * 주문은 만들지 않고, 운영진이 입금을 확인해 회원 상세에서 개수를 늘린다. 계좌이체만 안내한다(프립 상품에는 이 옵션이 없다).
 * 모바일: 설명과 −/+ 버튼이 한 줄에 들어가고, 버튼은 40px 이다.
 */
export function PrefPickPurchase({ held, room, price, bank }: { held: number; room: number; price: number; bank: BankInfo }) {
  const [extra, setExtra] = useState(1);

  if (price <= 0) {
    return null;
  }

  const max = held + room;

  return (
    <section id="pref-pick" className="card-soft flex scroll-mt-24 flex-col gap-4 rounded-3xl bg-white p-5">
      <div>
        <h2 className="text-base font-bold text-zinc-900">
          선호 조건 추가 <span className="ml-1 text-sm font-bold text-brand-600">지금 {held}개</span>
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-700">꼭 맞출 조건을 더 고르고 싶을 때 따로 구매해요. 늘린 개수는 소개권이 바뀌어도 계속 쓸 수 있어요.</p>
      </div>
      {/* 더 살 수 있는 개수를 먼저 크게 보여 준다(최대 개수를 넘게 결제하지 않게). */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {[["지금", `${held}개`], ["최대", `${max}개`], ["더 살 수 있어요", `${room}개`]].map(([label, value], i) => (
          <div key={label} className={"rounded-2xl px-2 py-3 " + (i === 2 ? "bg-brand-500 text-white" : "bg-zinc-50 text-zinc-800")}>
            <p className={"text-xs " + (i === 2 ? "text-brand-50" : "text-zinc-500")}>{label}</p>
            <p className="text-lg font-extrabold">{value}</p>
          </div>
        ))}
      </div>
      {room <= 0 ? (
        <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-sm font-semibold leading-relaxed text-zinc-700">선호 조건을 최대 {max}개 모두 가지고 있어요. 더 구매할 수 없어요.</p>
      ) : (
        <>
          <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3">
            <span className="flex flex-col">
              <span className="text-sm font-semibold text-zinc-800">추가할 개수</span>
              <span className="text-xs text-zinc-600">1개당 {formatPrice(price)} · {room}개까지</span>
            </span>
            <span className="flex items-center gap-3">
              <button type="button" onClick={() => setExtra(Math.max(1, extra - 1))} disabled={extra <= 1} aria-label="하나 줄이기" className="size-10 rounded-full bg-white text-lg font-bold text-brand-600 disabled:opacity-40">−</button>
              <span className="w-6 text-center text-lg font-extrabold text-zinc-900">{Math.min(extra, room)}</span>
              <button type="button" onClick={() => setExtra(Math.min(room, extra + 1))} disabled={extra >= room} aria-label="하나 늘리기" className="size-10 rounded-full bg-white text-lg font-bold text-brand-600 disabled:opacity-40">+</button>
            </span>
          </div>
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800">
            최대 {max}개를 넘게 결제하면 넘는 만큼은 넣어 드릴 수 없어요. 결제한 개수는 운영진이 확인한 뒤에 늘어나니, 늘어나기 전에 같은 내용으로 다시 결제하지 마세요.
          </p>
          <PurchaseGuide product={`선호 조건 ${Math.min(extra, room)}개 추가 (${held}개 → ${held + Math.min(extra, room)}개)`} amount={price * Math.min(extra, room)} bank={bank} fripUrl="" />
        </>
      )}
    </section>
  );
}
