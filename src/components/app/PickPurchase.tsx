"use client";

import Link from "next/link";
import { useState } from "react";
import { OrderButton } from "@/components/app/OrderButton";
import { formatPrice, ORDER_KIND } from "@/domain/payment";

/**
 * 선호 조건 추가 구매. 개수를 고르면 가격(개당 가격 × 개수)을 보여 주고, 구매하면 입금 안내로 이동한다.
 * 개당 가격은 payment_settings.pref_pick_price(DB)이고, 고를 수 있는 최대 개수는 서버가 다시 확인한다.
 */
export function PickPurchase({ base, limit, max, price, buyable, pending }: { base: number; limit: number; max: number; price: number; buyable: number; pending: number }) {
  const [count, setCount] = useState(1);
  const safeCount         = Math.min(count, Math.max(buyable, 1));

  return (
    <section className="card-soft flex flex-col gap-3 rounded-3xl bg-white p-5">
      <h2 className="text-base font-bold text-zinc-900">더 많은 조건을 고르고 싶다면</h2>
      <p className="text-sm leading-relaxed text-zinc-600">
        기본 {base}개는 무료예요. 지금은 {limit}개까지 고를 수 있고, 최대 {max}개까지 늘릴 수 있어요. 1개 추가마다 {price > 0 ? formatPrice(price) : "가격 준비 중"}이에요.
      </p>

      {pending > 0 ? (
        <p className="rounded-2xl bg-zinc-50 px-4 py-3 text-xs leading-relaxed text-zinc-600">
          입금 확인을 기다리는 추가 주문이 있어요({pending}개). 운영진이 입금을 확인하면 고를 수 있는 개수가 늘어나요.{" "}
          <Link href="/tickets" className="font-semibold text-brand-600">주문 내역 보기</Link>
        </p>
      ) : null}

      {buyable > 0 && price > 0 ? (
        <>
          <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3">
            <span className="text-sm font-semibold text-zinc-700">추가할 개수</span>
            <span className="flex items-center gap-3">
              <button type="button" onClick={() => setCount(Math.max(1, safeCount - 1))} disabled={safeCount <= 1} aria-label="하나 줄이기" className="size-8 rounded-full bg-white text-lg font-bold text-brand-600 disabled:opacity-40">−</button>
              <span className="w-6 text-center text-lg font-extrabold text-zinc-900">{safeCount}</span>
              <button type="button" onClick={() => setCount(Math.min(buyable, safeCount + 1))} disabled={safeCount >= buyable} aria-label="하나 늘리기" className="size-8 rounded-full bg-white text-lg font-bold text-brand-600 disabled:opacity-40">+</button>
            </span>
          </div>
          <OrderButton
            body={{ kind: ORDER_KIND.PICK, count: safeCount }}
            label={`${safeCount}개 추가하기 · ${formatPrice(price * safeCount)}`}
            confirmTitle={`선호 조건을 ${safeCount}개 더 고를 수 있게 할까요?`}
            confirmMessage={`${formatPrice(price * safeCount)}을 계좌이체로 결제해요. 입금이 확인되면 바로 고를 수 있어요.`}
          />
        </>
      ) : buyable === 0 ? (
        <p className="rounded-2xl bg-zinc-50 py-3 text-center text-sm text-zinc-400">더 추가할 수 있는 조건이 없어요</p>
      ) : (
        <p className="rounded-2xl bg-zinc-50 py-3 text-center text-sm text-zinc-400">가격을 준비하고 있어요</p>
      )}
    </section>
  );
}
