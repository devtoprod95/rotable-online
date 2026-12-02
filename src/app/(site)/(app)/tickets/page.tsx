import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { OrderButton } from "@/components/app/OrderButton";
import { MEMBER_STATUS } from "@/domain/member-options";
import { formatPrice, ORDER_KIND, ORDER_KIND_LABEL, ORDER_STATUS_LABEL } from "@/domain/payment";
import { getQuota, listOrdersForMember, listPlans } from "@/server/repositories/payment";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "이용권" };

/** 이용권. 이용권으로 소개받을 프로필 수를 정하고, 계좌이체로 결제한다. 승인된 회원만 쓴다. */
export default function TicketsPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">이용권</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
        <TicketsBody />
      </Suspense>
      <Link href="/home" className="text-center text-sm font-semibold text-brand-600">
        ← 홈으로
      </Link>
    </>
  );
}

async function TicketsBody() {
  const member = await getCurrentMember();
  if (member === null || member.status !== MEMBER_STATUS.ACTIVE) {
    redirect("/home");
  }

  const [plans, quota, orders] = await Promise.all([listPlans(), getQuota(member.id), listOrdersForMember(member.id)]);

  return (
    <>
      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">내 소개 현황</h2>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "받을 수 있는 수", value: quota.granted },
            { label: "받은 수",         value: quota.used },
            { label: "남은 수",         value: quota.remaining },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-brand-50 px-2 py-3">
              <p className="text-xl font-extrabold text-zinc-900">{item.value}</p>
              <p className="text-[11px] text-zinc-500">{item.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">소개 수를 모두 받으면 소개가 멈춰요. 이어서 소개받으려면 이용권을 다시 결제해 주세요.</p>
      </section>

      <section className="flex flex-col gap-3">
        {plans.map((plan) => (
          <div key={plan.id} className="card-soft flex flex-col gap-3 rounded-3xl bg-white p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold text-brand-700">{plan.name}</h2>
              <p className="text-base font-bold text-zinc-900">{formatPrice(plan.price)}</p>
            </div>
            <p className="text-sm text-zinc-600">운영진이 직접 고른 프로필 {plan.profileCount}명을 소개해 드려요.</p>
            {plan.price > 0 ? (
              <OrderButton
                body={{ kind: ORDER_KIND.PLAN, planId: plan.id }}
                label={`${plan.name} 이용권 구매하기`}
                confirmTitle={`${plan.name} 이용권을 구매할까요?`}
                confirmMessage="다음 화면에서 입금할 계좌를 안내해 드려요."
              />
            ) : (
              <p className="rounded-2xl bg-zinc-50 py-3 text-center text-sm text-zinc-400">가격을 준비하고 있어요</p>
            )}
          </div>
        ))}
      </section>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">주문 내역</h2>
        {orders.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-zinc-50 py-6 text-center text-sm text-zinc-400">아직 주문이 없어요</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-zinc-100">
            {orders.map((order) => (
              <li key={order.id}>
                <Link href={`/tickets/${order.id}`} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-bold text-zinc-900">
                      {ORDER_KIND_LABEL[order.kind]}
                      {order.kind === ORDER_KIND.PLAN ? ` · ${order.planName}` : order.kind === ORDER_KIND.PICK ? ` · ${order.pickCount}개` : ""}
                    </p>
                    <p className="text-xs text-zinc-500">{order.createdAt.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })} · {formatPrice(order.amount)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{ORDER_STATUS_LABEL[order.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
