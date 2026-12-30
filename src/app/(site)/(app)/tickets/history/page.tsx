import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoadingMark } from "@/shared/components/NavigationLoading";
import { Suspense } from "react";
import { BackLink } from "@/shared/components/BackLink";
import { ListPager } from "@/shared/components/ListPager";
import { PURCHASE_KIND, PURCHASE_KIND_LABEL, MEMBER_INTRO_RETURN_LABEL, TICKET_KIND, TICKET_KIND_LABEL, TICKET_STATUS_LABEL } from "@/features/payment/domain/payment";
import { buildQuery, parsePage, totalPagesOf } from "@/shared/lib/pagination";
import { findReturnedMatchTickets, listPurchasesForMember, listTicketsForMember, listReturnedIntroductions } from "@/features/payment/server/repository";
import { MATCH_TICKET_RETURN_LABEL } from "@/features/payment/domain/match-ticket";
import { getCurrentMember } from "@/features/auth/server/session";

const formatWhen = (date: Date): string => date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" });

export const metadata: Metadata = { title: "주문 내역" };

/** 주문 내역(주문 탭의 [주문 내역] 버튼). 운영진이 지급해 생긴 주문, 지급받은 매칭권, 자동으로 돌려받은 소개 수·매칭권을 시간순(최신순)으로 10개씩 보여 준다. 승인 전 회원에게는 빈 목록이 보인다.
 * 금액과 지급 명목(운영 기록용. 예: "기존 데이터 이전")은 회원에게 보여 주지 않는다. 받은 금액은 관리자 매출 화면에서만 본다. */
const PAGE_SIZE = 10;

export default function OrderHistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <>
      <h1 className="text-2xl font-extrabold text-zinc-900">주문 내역</h1>
      <Suspense fallback={<LoadingMark />}>
        <HistoryBody searchParams={searchParams} />
      </Suspense>
      <BackLink fallbackHref="/tickets" />
    </>
  );
}

async function HistoryBody({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const member = await getCurrentMember();
  if (member === null) {
    redirect("/login");
  }

  // 승인 전 회원도 주문 탭의 [주문 내역] 버튼으로 들어올 수 있으므로 쫓아내지 않는다. 내역이 없으면 빈 목록 안내가 나온다.
  const [orders, grants, returned, tickets] = await Promise.all([listTicketsForMember(member.id), listPurchasesForMember(member.id, 200), listReturnedIntroductions(member.id), findReturnedMatchTickets([member.id])]);

  // 주문에 더해, 아직 주문으로 바뀌지 않은 운영진 지급 매칭권(보유분)도 같은 목록에 시간순으로 보여 준다. 소개권 지급은 주문으로 이미 들어 있다.
  const history = [
    ...orders.map((order) => ({ type: "order" as const, at: order.createdAt, order })),
    ...grants.filter((grant) => grant.kind !== PURCHASE_KIND.PLAN).map((grant) => ({ type: "grant" as const, at: grant.createdAt, grant })),
    ...returned.map((intro) => ({ type: "returned" as const, at: intro.returnedAt, intro })), // 자동으로 돌려받은 소개 수
    ...tickets.map((ticket) => ({ type: "ticket" as const, at: ticket.returnedAt, ticket })), // 자동으로 돌려받은 매칭권(상대가 사지 않은 채 연결이 끝남)
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  // 쪽 나누기: 주문과 매칭권 지급을 시간순으로 섞은 목록이라 모아서 자른다(회원 한 명의 기록이라 많지 않다).
  const pages = totalPagesOf(history.length, PAGE_SIZE);
  const page  = Math.min(parsePage((await searchParams).page), pages);
  const rows  = history.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <section className="card-soft rounded-3xl bg-white p-5">
      {history.length === 0 ? (
        <p className="rounded-2xl bg-zinc-50 py-6 text-center text-sm text-zinc-400">아직 주문이 없어요</p>
      ) : (
        <ul className="flex flex-col divide-y divide-zinc-100">
          {rows.map((item) => item.type === "ticket" ? (
            <li key={`ticket-${item.ticket.orderId}`} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-900">매칭권 1회 돌려받음</p>
                <p className="text-xs text-zinc-500">{formatWhen(item.ticket.returnedAt)} · {MATCH_TICKET_RETURN_LABEL[item.ticket.reason]}</p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">반환</span>
            </li>
          ) : item.type === "returned" ? (
            <li key={`returned-${item.intro.id}`} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-900">소개 1회 돌려받음</p>
                <p className="text-xs text-zinc-500">{formatWhen(item.intro.returnedAt)} · {MEMBER_INTRO_RETURN_LABEL[item.intro.reason]}</p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">반환</span>
            </li>
          ) : item.type === "grant" ? (
            <li key={`grant-${item.grant.id}`} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-900">{PURCHASE_KIND_LABEL[item.grant.kind]} +{item.grant.quantity}{item.grant.kind === PURCHASE_KIND.MATCH ? "장" : "개"}</p>
                <p className="text-xs text-zinc-500">{formatWhen(item.grant.createdAt)}{item.grant.revokedQuantity !== null ? ` · ${item.grant.revokedQuantity}${item.grant.kind === PURCHASE_KIND.MATCH ? "장" : "개"} 회수됨` : ""}</p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">운영진 지급</span>
            </li>
          ) : (
            <li key={item.order.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-zinc-900">
                  {item.order.kind === TICKET_KIND.PLAN
                    ? `${TICKET_KIND_LABEL[item.order.kind]} · ${item.order.planName}`
                    : `매칭권 사용${item.order.counterpart ? `(${item.order.counterpart}님)` : ""}`}
                </p>
                <p className="text-xs text-zinc-500">{formatWhen(item.order.createdAt)}</p>
              </div>
              <span className="shrink-0 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{TICKET_STATUS_LABEL[item.order.status]}</span>
            </li>
          ))}
        </ul>
      )}
      <ListPager page={page} pages={pages} hrefFor={(n) => `/tickets/history${buildQuery({ page: n > 1 ? n : undefined })}`} />
    </section>
  );
}
