import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { getOpenEventItems } from "@/features/marketing/server/repository";
import { KakaoSupportButton } from "@/features/site/components/KakaoSupportButton";
import { BackLink } from "@/shared/components/BackLink";
import { PlanPurchase, PrefPickPurchase } from "@/features/payment/components/PlanPurchase";
import { OPEN_EVENT, formatRemaining } from "@/features/payment/domain/payment";
import { MEMBER_STATUS, PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { findPrefPickBase } from "@/features/member/server/repository";
import { getMatchTicketBalance, getPaymentSettings, getQuota, listPlanTickets, listPlans } from "@/features/payment/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";

export const metadata: Metadata = { title: "주문" };

/**
 * 주문(하단 탭): 소개권 구매 안내(계좌이체·프립)와 선호 조건 추가 구매 안내. 승인된 회원만 쓴다.
 * 평생소개권은 받은 적이 없을 때만 보여 주고, 가격은 다른 소개권처럼 ticket_plans.price 다(결제 설정에서 고친다).
 * 구매는 안내만 하고, 운영진이 확인해 지급하면 주문 내역(/tickets/history)에 생긴다.
 */
export default function TicketsPage() {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-zinc-900">주문</h1>
        <Link href="/tickets/history" className="rounded-full border border-brand-300 bg-white px-4 py-2 text-sm font-bold text-brand-600 transition hover:bg-brand-50">
          주문 내역
        </Link>
      </div>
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
        <p className="font-bold text-zinc-900">승인이 끝나면 소개권을 받을 수 있어요</p>
        <p className="mt-1">운영진이 가입 정보를 확인하고 승인하면 이곳에서 소개권과 주문 내역을 볼 수 있어요.</p>
      </section>
    );
  }

  const [plans, quota, settings, base, tickets, balance, eventItems] = await Promise.all([
    listPlans(),
    getQuota(member.id),
    getPaymentSettings(),
    findPrefPickBase(member.id),
    listPlanTickets(member.id),
    getMatchTicketBalance(member.id),
    getOpenEventItems(),
  ]);

  const bank     = { name: settings.bankName, account: settings.bankAccount, holder: settings.bankHolder };
  // 무료 이벤트는 운영진이 확인 후 지급한다. 일반 Basic은 별도 판매 상품이다.
  const claimed    = tickets.some((ticket) => ticket.reason === OPEN_EVENT.reason);
  const freeItems  = claimed ? [] : eventItems.filter((item) => item.price === 0 && !(item.key === OPEN_EVENT.items[0].key && quota.unlimited));
  const sellable   = plans.filter((p) => p.unlimited ? !quota.unlimited && p.price > 0 : p.price > 0 || settings.fripUrl !== "");

  return (
    <>
      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">
          내 소개권 {tickets.length === 0 ? <span className="ml-1 text-sm font-bold text-brand-600">아직 없어요</span> : null}
        </h2>
        {tickets.length > 0 ? (
          <ul className="mt-3 flex flex-col gap-2">
            {tickets.map((t) => (
              <li key={t.orderId} className={`rounded-2xl px-4 py-3 ${t.active ? "bg-brand-50 ring-1 ring-brand-200" : "bg-zinc-50"}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-zinc-900">{t.name}{t.reason ? ` · ${t.reason}` : ""}</p>
                  <span className="shrink-0 text-xs font-bold text-brand-700">{t.remaining === 0 ? "모두 사용" : t.active ? "사용 중" : t.unlimited ? "이어서 사용" : "대기"}</span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-600">{t.unlimited ? `소개 횟수 제한 없음 · 받은 소개 ${t.used}명` : `소개 ${t.remaining}/${t.total}명 남음`}</p>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "받을 수 있는 소개", value: quota.unlimited ? "무제한" : quota.granted },
            { label: "받은 소개(누계)",   value: quota.used },
            { label: "남은 소개",         value: quota.unlimited ? formatRemaining(quota.remaining) : quota.remaining },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl bg-brand-50 px-2 py-3">
              <p className="text-xl font-extrabold text-zinc-900">{item.value}</p>
              <p className="text-[11px] text-zinc-600">{item.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">
          &lsquo;받은 소개(누계)&rsquo;는 지금까지 받은 소개의 총 수예요.
        </p>
        <p className="mt-2 text-[13px] leading-relaxed text-zinc-700">
          {quota.unlimited ? `${OPEN_EVENT.planName}이 있어 소개 횟수 제한 없이 소개받아요.` : "소개 수를 모두 받으면 소개가 멈춰요. 소개권을 더 구매하면 남은 소개를 다 쓴 뒤 이어서 사용돼요."}
          {" "}선호 조건은 {base}개를 가지고 있어요.
        </p>
      </section>

      <section className="card-soft rounded-3xl bg-white p-5">
        <h2 className="text-base font-bold text-zinc-900">
          보유 매칭권 <span className="ml-1 text-sm font-bold text-brand-600">{balance.remaining}장</span>
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-zinc-500">서로 매칭 희망이 되면 보유한 매칭권을 한 장씩 써서 바로 연결돼요. 받은 내역은 위쪽 [주문 내역]에서 볼 수 있어요.</p>
      </section>

      {freeItems.length > 0 ? (
        <section className="card-soft flex flex-col gap-3 rounded-3xl bg-white p-5">
          <h2 className="text-base font-bold text-zinc-900">{OPEN_EVENT.title} · 무료</h2>
          {freeItems.map((item) => (
            <div key={item.key}>
              <p className="font-bold text-brand-700">{item.name}</p>
              <p className="text-sm text-zinc-600">{item.short}</p>
            </div>
          ))}
          <p className="text-sm leading-relaxed text-zinc-700">가입한 플랫폼과 성함, 원하는 상품 한 가지를 알려 주세요. 운영진이 확인한 뒤 무료로 넣어 드려요.</p>
          <KakaoSupportButton />
        </section>
      ) : null}
      {sellable.length > 0 ? <PlanPurchase plans={sellable} bank={bank} fripUrl={settings.fripUrl} /> : null}
      <PrefPickPurchase held={base} room={Math.max(0, PREF_PICK_LIMIT.MAX - base)} price={settings.prefPickPrice} bank={bank} />
    </>
  );
}
