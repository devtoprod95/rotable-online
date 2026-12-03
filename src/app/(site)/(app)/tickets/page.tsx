import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/components/NavigationLoading";
import { Suspense } from "react";
import { BackLink } from "@/components/app/BackLink";
import { PlanOrderCard } from "@/components/app/PlanOrderCard";
import { MEMBER_STATUS, PREF_PICK_LIMIT } from "@/domain/member-options";
import { ORDER_KIND, ORDER_KIND_LABEL, ORDER_STATUS, ORDER_STATUS_LABEL, orderPriceLabel, planPurchaseBlock } from "@/domain/payment";
import { findPrefPickBase } from "@/server/repositories/member";
import { findOpenPlanOrder, getCurrentPlan, getPaymentSettings, getQuota, listOrdersForMember, listPlans } from "@/server/repositories/payment";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "주문" };

/** 주문(하단 탭). 이용권과 주문 내역. 소개받을 프로필 수(이용권)와 고를 수 있는 선호 조건 수(기본 + 추가)를 함께 정해 계좌이체로 결제한다. 승인된 회원만 쓴다. */
export default function TicketsPage() {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">주문</h1>
      <Suspense fallback={<LoadingMark />}>
        <TicketsBody />
      </Suspense>
      <BackLink fallbackHref="/home" />
    </>
  );
}

async function TicketsBody() {
  const member = await getCurrentMember();
  if (member === null) {
    redirect("/login");
  }

  // 하단 탭(주문)에서 누구나 들어올 수 있으므로, 승인 전이면 쫓아내지 않고 안내만 보여 준다.
  if (member.status !== MEMBER_STATUS.ACTIVE) {
    return (
      <section className="card-soft rounded-3xl bg-white p-5 text-sm leading-relaxed text-zinc-600">
        <p className="font-bold text-zinc-900">승인이 끝나면 이용권을 구매할 수 있어요</p>
        <p className="mt-1">운영진이 가입 정보를 확인하고 승인하면 이곳에서 이용권과 주문 내역을 볼 수 있어요.</p>
      </section>
    );
  }

  const [plans, quota, orders, settings, base, current, openPlan] = await Promise.all([
    listPlans(),
    getQuota(member.id),
    listOrdersForMember(member.id),
    getPaymentSettings(),
    findPrefPickBase(member.id),
    getCurrentPlan(member.id),
    findOpenPlanOrder(member.id),
  ]);

  const blocked = planPurchaseBlock(quota.remaining, openPlan?.status ?? null);

  return (
    <>
      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">
          내 이용권 <span className="ml-1 text-sm font-bold text-brand-600">{current ? `${current.name} · 선호 조건 ${Math.min(PREF_PICK_LIMIT.MAX, base + current.pickCount)}개` : "아직 없어요"}</span>
        </h2>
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
        <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">소개 수를 모두 받으면 소개가 멈춰요. 이용권은 남은 소개 수를 모두 받은 뒤에 다시 구매할 수 있어요.</p>
      </section>

      <section className="flex flex-col gap-3">
        {plans.map((plan) => (
          <PlanOrderCard key={plan.id} plan={plan} base={base} room={Math.max(0, PREF_PICK_LIMIT.MAX - base)} pickPrice={settings.prefPickPrice} hasWaiting={openPlan?.status === ORDER_STATUS.WAITING} blocked={blocked} />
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
                      {order.kind === ORDER_KIND.PLAN ? ` · ${order.planName}${order.pickCount > 0 ? ` + 선호 조건 ${order.pickCount}개` : ""}` : ""}
                    </p>
                    <p className="text-xs text-zinc-500">{order.createdAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" })} · {orderPriceLabel(order)}{order.cancelledAt ? ` · 취소 ${order.cancelledAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" })}` : ""}</p>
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
