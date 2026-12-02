"use client";

import { useState } from "react";
import { OrderButton } from "@/components/app/OrderButton";
import { formatPrice, ORDER_KIND } from "@/domain/payment";

/**
 * 이용권 카드. 이용권과 함께 선호 조건 추가 개수를 정하고(−/+), 합계 금액을 보여 준 뒤 주문한다.
 * 기본 개수(base)는 이용권에 포함되고, 1개 추가마다 pickPrice 원이 더해진다(최대 base + room 개). 금액과 한도는 서버가 다시 확인한다.
 */
export function PlanOrderCard({
  plan,
  base,
  room,
  pickPrice,
  hasWaiting,
  blocked,
}: {
  plan:       { id: number; name: string; profileCount: number; price: number };
  base:       number;  // 이용권에 포함된 선호 조건 기본 개수
  room:       number;  // 더 추가할 수 있는 개수(최대 개수 - 기본 개수)
  pickPrice:  number;  // 선호 조건 1개 추가 가격. 0 이면 추가할 수 없다
  hasWaiting: boolean;       // 결제 대기 중인 이용권 주문이 있는가(새로 주문하면 취소된다)
  blocked:    string | null; // 지금 살 수 없는 이유(남은 소개 수가 있음 등). null 이면 살 수 있다
}) {
  const [extra, setExtra] = useState(0);
  const canAdd            = pickPrice > 0 && room > 0;
  const total             = plan.price + pickPrice * extra;

  return (
    <div className="card-soft flex flex-col gap-3 rounded-3xl bg-white p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-extrabold text-brand-700">{plan.name}</h2>
        <p className="text-base font-bold text-zinc-900">{formatPrice(plan.price)}</p>
      </div>
      <p className="text-sm text-zinc-600">
        운영진이 직접 고른 프로필 {plan.profileCount}명을 소개해 드려요. 중요한 선호 조건 {base}개가 포함돼요.
      </p>

      {blocked !== null ? (
        <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-center text-sm leading-relaxed text-zinc-500">{blocked}</p>
      ) : plan.price > 0 ? (
        <>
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
          <OrderButton
            body={{ kind: ORDER_KIND.PLAN, planId: plan.id, extraPicks: extra }}
            label={`${plan.name} 구매하기 · ${formatPrice(total)}`}
            confirmTitle={`${plan.name} 이용권을 구매할까요?`}
            confirmMessage={
              `선호 조건 ${base + extra}개를 고를 수 있어요. 합계 ${formatPrice(total)}이고, 다음 화면에서 입금할 계좌를 안내해 드려요.` +
              (hasWaiting ? "\n\n결제 대기 중인 기존 이용권 주문은 취소돼요." : "")
            }
          />
        </>
      ) : (
        <p className="rounded-2xl bg-zinc-50 py-3 text-center text-sm text-zinc-400">가격을 준비하고 있어요</p>
      )}
    </div>
  );
}
