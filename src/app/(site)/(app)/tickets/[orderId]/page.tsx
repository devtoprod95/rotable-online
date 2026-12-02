import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { OrderActions } from "@/components/app/OrderActions";
import { MEMBER_STATUS } from "@/domain/member-options";
import { formatPrice, ORDER_KIND, ORDER_KIND_LABEL, ORDER_STATUS, ORDER_STATUS_LABEL } from "@/domain/payment";
import { findOrderForMember, getPaymentSettings } from "@/server/repositories/payment";
import { getCurrentMember } from "@/server/services/session";

export const metadata: Metadata = { title: "입금 안내" };

/** 주문의 입금 안내. 계좌와 금액을 알려 주고, 입금을 마치면 [입금 완료]로 운영진에게 알린다. */
export default function OrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">입금 안내</h1>
      <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
        <OrderBody params={params} />
      </Suspense>
      <Link href="/tickets" className="text-center text-sm font-semibold text-brand-600">
        ← 이용권으로
      </Link>
    </>
  );
}

const STATUS_NOTE: Record<string, string> = {
  [ORDER_STATUS.REPORTED]:  "입금 완료를 알렸어요. 운영진이 입금을 확인하면 이용할 수 있어요.",
  [ORDER_STATUS.CONFIRMED]: "결제가 확인되었어요. 감사합니다.",
  [ORDER_STATUS.CANCELLED]: "취소된 주문이에요.",
};

async function OrderBody({ params }: { params: Promise<{ orderId: string }> }) {
  const member = await getCurrentMember();
  if (member === null || member.status !== MEMBER_STATUS.ACTIVE) {
    redirect("/home");
  }

  const id    = Number((await params).orderId);
  const order = Number.isInteger(id) ? await findOrderForMember(id, member.id) : null;
  if (order === null) {
    notFound();
  }

  const settings = await getPaymentSettings();
  const hasBank  = settings.bankName !== "" && settings.bankAccount !== "";

  return (
    <>
      <section className="card-soft rounded-3xl bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-zinc-900">
            {ORDER_KIND_LABEL[order.kind]}
            {order.kind === ORDER_KIND.PLAN ? ` · ${order.planName} (${order.profileCount}명)` : order.kind === ORDER_KIND.PICK ? ` · ${order.pickCount}개` : ""}
          </h2>
          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{ORDER_STATUS_LABEL[order.status]}</span>
        </div>
        <p className="mt-3 text-3xl font-extrabold text-zinc-900">{formatPrice(order.amount)}</p>
        {STATUS_NOTE[order.status] ? <p className="mt-2 text-sm text-zinc-600">{STATUS_NOTE[order.status]}</p> : null}
      </section>

      {order.status === ORDER_STATUS.WAITING ? (
        <>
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
              <p className="mt-3 rounded-2xl bg-zinc-50 py-4 text-center text-sm text-zinc-500">입금 계좌를 준비하고 있어요. 운영진에게 문의해 주세요.</p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-zinc-500">입금자명은 가입한 성함으로 보내 주세요. 입금 후 아래 [입금 완료]를 눌러 주시면 운영진이 확인해요.</p>
          </section>
          {hasBank ? <OrderActions orderId={order.id} /> : null}
        </>
      ) : null}
    </>
  );
}
