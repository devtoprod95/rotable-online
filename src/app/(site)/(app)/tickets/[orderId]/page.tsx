import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { KakaoSupportButton } from "@/components/KakaoSupportButton";
import { LoadingMark } from "@/components/NavigationLoading";
import { Suspense } from "react";
import { MatchTicketPolicy } from "@/components/app/MatchTicketPolicy";
import { OrderActions } from "@/components/app/OrderActions";
import { MEMBER_STATUS } from "@/domain/member-options";
import { ORDER_KIND, orderPriceLabel, ORDER_KIND_LABEL, ORDER_STATUS, ORDER_STATUS_LABEL, type OrderKind } from "@/domain/payment";
import { findOrderForMember, getPaymentSettings } from "@/server/repositories/payment";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "입금 안내" };

/** 주문의 입금 안내. 계좌와 금액을 알려 주고, 입금을 마치면 [입금 완료]로 운영진에게 알린다. */
export default function OrderPage({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ replaced?: string }> }) {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">입금 안내</h1>
      <Suspense fallback={<LoadingMark />}>
        <OrderBody params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const STATUS_NOTE: Record<string, string> = {
  [ORDER_STATUS.REPORTED]:  "입금 완료를 알렸어요. 운영진이 결제를 확인하면 이용할 수 있어요.",
  [ORDER_STATUS.CONFIRMED]: "결제가 확인되었어요. 감사합니다.",
  [ORDER_STATUS.CANCELLED]: "취소된 주문이에요.",
};

/** 주문을 시작한 화면으로 돌아가는 링크. 매칭권은 매칭, 이용권은 이용권 화면이다. */
const BACK: Record<OrderKind, { href: string; label: string }> = {
  [ORDER_KIND.PLAN]:  { href: "/tickets", label: "← 주문으로" },
  [ORDER_KIND.MATCH]: { href: "/matches/mutual", label: "← 매칭으로" },
};

async function OrderBody({ params, searchParams }: { params: Promise<{ orderId: string }>; searchParams: Promise<{ replaced?: string }> }) {
  const member = await getCurrentMember();
  if (member === null || member.status !== MEMBER_STATUS.ACTIVE) {
    redirect("/home");
  }

  const id    = Number((await params).orderId);
  const order = Number.isInteger(id) ? await findOrderForMember(id, member.id) : null;
  if (order === null) {
    notFound();
  }

  const replaced = Number((await searchParams).replaced);
  const settings = await getPaymentSettings();
  const hasBank  = settings.bankName !== "" && settings.bankAccount !== "";

  return (
    <>
      {Number.isInteger(replaced) && replaced > 0 ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
          결제 대기 중이던 이전 주문 {replaced}건은 새 주문으로 바꾸면서 취소했어요.
        </p>
      ) : null}
      <section className="card-soft rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-zinc-900">
            {ORDER_KIND_LABEL[order.kind]}
            {order.kind === ORDER_KIND.PLAN ? ` · ${order.planName} (소개 ${order.profileCount}명${order.pickCount > 0 ? `, 선호 조건 ${order.pickCount}개 추가` : ""})` : ""}
          </h2>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{ORDER_STATUS_LABEL[order.status]}</span>
        </div>
        <p className="mt-3 text-3xl font-extrabold text-zinc-900">{orderPriceLabel(order)}</p>
        {order.grantReason !== null ? <p className="mt-2 text-sm text-zinc-600">운영진이 지급한 {order.kind === ORDER_KIND.PLAN ? "이용권" : "매칭권"}이에요. 명목: {order.grantReason}</p> : null}
        {order.grantReason === null && STATUS_NOTE[order.status] ? <p className="mt-2 text-sm text-zinc-600">{STATUS_NOTE[order.status]}</p> : null}
        <p className="mt-2 text-xs text-zinc-500">주문한 시각: {order.createdAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" })}</p>
        {order.cancelledAt ? <p className="mt-1 text-xs text-zinc-500">취소한 시각: {order.cancelledAt.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" })}</p> : null}
      </section>

      {order.status === ORDER_STATUS.WAITING ? (
        <>
          {order.kind === ORDER_KIND.MATCH ? <MatchTicketPolicy /> : null}
          <section className="card-soft rounded-3xl bg-white p-5">
            <h2 className="text-base font-bold text-zinc-900">입금 계좌</h2>
            {hasBank ? (
              <dl className="mt-3 flex flex-col gap-2 text-sm">
                <div className="flex justify-between"><dt className="text-zinc-500">은행</dt><dd className="font-bold text-zinc-900">{settings.bankName}</dd></div>
                <div className="flex justify-between"><dt className="text-zinc-500">계좌번호</dt><dd className="font-bold text-zinc-900">{settings.bankAccount}</dd></div>
                <div className="flex justify-between"><dt className="text-zinc-500">예금주</dt><dd className="font-bold text-zinc-900">{settings.bankHolder}</dd></div>
                <div className="flex justify-between"><dt className="text-zinc-500">입금자명</dt><dd className="font-bold text-zinc-900">{member.name}</dd></div>
              </dl>
            ) : (
              <div className="mt-3 rounded-2xl bg-zinc-50 p-4 text-center text-sm text-zinc-500">
                <p>입금 계좌를 준비하고 있어요.</p>
                <KakaoSupportButton className="mt-3" />
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">입금자명은 가입한 성함으로 보내 주세요. 입금 후 아래 [입금 완료]를 눌러 주시면 운영진이 확인해요.</p>
          </section>
          {hasBank ? <OrderActions orderId={order.id} /> : null}
        </>
      ) : null}

      <Link href={BACK[order.kind].href} className="text-center text-sm font-semibold text-brand-600">
        {BACK[order.kind].label}
      </Link>
    </>
  );
}
