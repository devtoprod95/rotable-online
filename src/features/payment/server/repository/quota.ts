import "server-only";
import { TICKET_KIND, TICKET_STATUS, INTRO_SOURCE } from "@/features/payment/domain/payment";
import { prisma } from "@/shared/server/prisma";

/** 소개 수(받을 수 있는 수·남은 수)와 지금 쓰는 소개권. */

export interface Quota {
  granted:   number;  // 받을 수 있는 소개 수 = 결제 완료된 소개권의 소개 수 합(평생소개권은 0 으로 더한다)
  used:      number;  // 지금까지 소개받은 수
  remaining: number;  // 남은 소개 수. 평생소개권이 있으면 Infinity(화면은 formatRemaining 으로 "무제한"이라 쓴다)
  unlimited: boolean; // 평생소개권(ticket_plans.unlimited)을 가졌는가
}

type Db = Pick<typeof prisma, "paymentTicket" | "matchIntroduction">;

/** 소개 수 계산 결과에 마지막으로 소개받은 시각을 더한 것(회원 목록의 "소개 필요" 판정용). NULL = 소개받은 적 없음. */
export interface MemberQuota extends Quota {
  lastIntroAt: Date | null;
}

/** 결제 완료된 소개권 주문 조건. 소개 수 계산·소개권 목록·평생소개권 확인이 같이 쓴다. */
const PLAN_TICKET = { kind: TICKET_KIND.PLAN, status: TICKET_STATUS.CONFIRMED } as const;

/**
 * 소개 수 계산. 판정 규칙은 여기 한 곳이다(회원 화면·관리자 화면·소개 만들기 트랜잭션·회원 목록이 같이 쓴다). db 에 트랜잭션을 넘길 수 있다.
 * 받을 수 있는 수 = 결제 완료된 소개권 주문의 profile_count 합(운영진 지급 소개권도 같은 주문), 남은 수 = 받을 수 있는 수 - 소개받은 건수(반환된 소개 제외).
 * 평생소개권(ticket_plans.unlimited) 주문이 있으면 남은 수는 Infinity 다.
 * 여러 회원을 한 번에 계산한다(테이블마다 쿼리 한 번). 마지막 소개 시각은 match_introductions 의 가장 최근 created_at 이다.
 */
export async function computeQuotas(db: Db, memberIds: number[]): Promise<Map<number, MemberQuota>> {
  const result = new Map<number, MemberQuota>(memberIds.map((id) => [id, { granted: 0, used: 0, remaining: 0, unlimited: false, lastIntroAt: null }]));
  if (memberIds.length === 0) {
    return result;
  }

  const [plans, lifetime, used] = await Promise.all([
    db.paymentTicket.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, ...PLAN_TICKET }, _sum: { profileCount: true } }),
    db.paymentTicket.findMany({ where: { memberId: { in: memberIds }, ...PLAN_TICKET, plan: { unlimited: true } }, select: { memberId: true }, distinct: ["memberId"] }),
    // 나를 선택한 분에게 직접 답한 행(source=reply)은 운영진 소개가 아니라서 세지 않는다.
    db.matchIntroduction.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, source: INTRO_SOURCE.ADMIN, returnedAt: null }, _count: { _all: true }, _max: { createdAt: true } }),
  ]);

  const planSum   = new Map(plans.map((r) => [Number(r.memberId), r._sum.profileCount ?? 0]));
  const unlimited = new Set(lifetime.map((r) => Number(r.memberId)));
  const usedBy    = new Map(used.map((r) => [Number(r.memberId), { count: r._count._all, last: r._max.createdAt }]));

  for (const id of memberIds) {
    const granted = planSum.get(id) ?? 0;
    const usedRow = usedBy.get(id);
    const count   = usedRow?.count ?? 0;
    const forever = unlimited.has(id);

    result.set(id, { granted, used: count, remaining: forever ? Infinity : Math.max(0, granted - count), unlimited: forever, lastIntroAt: usedRow?.last ?? null });
  }

  return result;
}

export async function computeQuota(db: Db, memberId: number): Promise<Quota> {
  const { granted, used, remaining, unlimited } = (await computeQuotas(db, [memberId])).get(memberId)!;

  return { granted, used, remaining, unlimited };
}

export const getQuota = (memberId: number): Promise<Quota> => computeQuota(prisma, memberId);

/** 이 회원이 평생소개권을 받은 적이 있는가(결제 완료 주문). 한 계정에 한 번만 지급한다. */
export async function findLifetimeHolders(db: Pick<typeof prisma, "paymentTicket">, memberIds: number[]): Promise<Set<number>> {
  const rows = await db.paymentTicket.findMany({ where: { memberId: { in: memberIds }, ...PLAN_TICKET, plan: { unlimited: true } }, select: { memberId: true }, distinct: ["memberId"] });

  return new Set(rows.map((r) => Number(r.memberId)));
}

/**
 * 소개권 한 장(결제 완료된 소개권 주문). 소개는 먼저 받은 소개권부터 차례로 쓴다(저장하지 않고 소개받은 건수를 오래된 소개권부터 채워 계산한다).
 * 평생소개권은 앞의 소개권이 다 쓰인 뒤 남은 소개를 모두 맡는다(남은 수 Infinity).
 * 선호 조건 개수는 소개권과 관계없다(지급 payment_purchases kind=pick 에서 계산).
 */
export interface PlanTicket {
  orderId:   number;
  name:      string;
  total:     number;  // 이 소개권의 소개 수(평생소개권은 0)
  used:      number;  // 이 소개권으로 받은 소개 수
  remaining: number;  // 이 소개권에 남은 소개 수(평생소개권은 Infinity)
  unlimited: boolean;
  reason:    string | null; // 운영진이 지급한 소개권의 명목. NULL = 회원이 직접 산 소개권
  active:    boolean; // 지금 쓰는 소개권(남은 소개가 있는 가장 오래된 것)
}

const TICKET_SELECT = { id: true, memberId: true, profileCount: true, plan: { select: { name: true, unlimited: true } }, purchase: { select: { reason: true } } } as const;

type TicketOrder = { id: bigint; profileCount: number; plan: { name: string; unlimited: boolean } | null; purchase: { reason: string } | null };

/** 소개권 주문(받은 순)과 소개받은 수로 소개권별 사용량을 계산한다. 계산 규칙은 여기 한 곳(한 명·여러 명 조회가 같이 쓴다). */
function ticketsOf(orders: TicketOrder[], used: number): PlanTicket[] {
  // 소개 수가 정해진 소개권부터 받은 순으로 채우고, 남은 소개는 평생소개권이 맡는다.
  let left = used;
  const limited = orders.filter((o) => !o.plan?.unlimited).map((o) => {
    const consumed = Math.min(left, o.profileCount);

    left -= consumed;

    return { o, consumed };
  });
  const lifetime = orders.find((o) => o.plan?.unlimited);

  const tickets: PlanTicket[] = orders.map((o) => {
    const reason = o.purchase?.reason ?? null;
    if (o.plan?.unlimited) {
      return { orderId: Number(o.id), name: o.plan.name, total: 0, used: o === lifetime ? left : 0, remaining: Infinity, unlimited: true, reason, active: false };
    }
    const consumed = limited.find((l) => l.o === o)!.consumed;

    return { orderId: Number(o.id), name: o.plan?.name ?? "", total: o.profileCount, used: consumed, remaining: o.profileCount - consumed, unlimited: false, reason, active: false };
  });

  const current = tickets.find((t) => !t.unlimited && t.remaining > 0) ?? tickets.find((t) => t.unlimited) ?? tickets[tickets.length - 1];
  if (current) {
    current.active = true;
  }

  return tickets;
}

/**
 * 여러 회원의 결제 완료된 소개권 목록(받은 순)을 쿼리 두 번으로 읽는다. 회원 목록처럼 한 쪽에 여러 명이 있을 때 회원마다 따로 조회하지 않게 한다
 * (회원마다 조회하면 동시에 수십 개의 쿼리가 연결을 기다려 느린 쿼리로 잡혔다).
 */
export async function listPlanTicketsFor(memberIds: number[]): Promise<Map<number, PlanTicket[]>> {
  const result = new Map<number, PlanTicket[]>(memberIds.map((id) => [id, []]));
  if (memberIds.length === 0) {
    return result;
  }

  const [orders, used] = await Promise.all([
    prisma.paymentTicket.findMany({ where: { memberId: { in: memberIds }, ...PLAN_TICKET }, orderBy: [{ confirmedAt: "asc" }, { id: "asc" }], select: TICKET_SELECT }),
    prisma.matchIntroduction.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, source: INTRO_SOURCE.ADMIN, returnedAt: null }, _count: { _all: true } }), // 반환된 소개는 소개 수를 쓰지 않는다
  ]);
  const usedBy = new Map(used.map((r) => [Number(r.memberId), r._count._all]));

  for (const id of memberIds) {
    result.set(id, ticketsOf(orders.filter((o) => Number(o.memberId) === id), usedBy.get(id) ?? 0));
  }

  return result;
}

/** 결제 완료된 소개권 목록(받은 순). 지금 쓰는 소개권이 없으면(모두 소진) 가장 최근 소개권을 active 로 본다. */
export async function listPlanTickets(memberId: number): Promise<PlanTicket[]> {
  return (await listPlanTicketsFor([memberId])).get(memberId) ?? [];
}

/**
 * 지금 소개권 표시 이름. 남은 소개가 있는 소개권을 쓰는 순서대로 " + " 로 잇는다(예: Basic 을 쓰는 중에 평생소개권도 있으면 "Basic + 평생소개권").
 * 모두 다 썼으면 가장 최근 소개권 이름. 소개권을 받은 적 없으면 null. 회원 목록·상세 보기·홈·내 정보가 같이 쓴다.
 */
export function planLabel(tickets: PlanTicket[]): string | null {
  const usable = tickets.filter((t) => t.remaining > 0).sort((a, b) => Number(a.unlimited) - Number(b.unlimited));

  return usable.length > 0 ? [...new Set(usable.map((t) => t.name))].join(" + ") : (tickets.find((t) => t.active)?.name ?? null);
}

/** 지금 소개권: 표시 이름(planLabel). 없으면 null(소개권을 받은 적 없음). */
export async function getCurrentPlan(memberId: number): Promise<{ name: string } | null> {
  const name = planLabel(await listPlanTickets(memberId));

  return name === null ? null : { name };
}

/** 여러 회원의 지금 소개권 표시 이름(planLabel). 소개권을 받은 적 없으면 null. 쿼리 두 번. */
export async function getCurrentPlans(memberIds: number[]): Promise<Map<number, string | null>> {
  const tickets = await listPlanTicketsFor(memberIds);

  return new Map(memberIds.map((id) => [id, planLabel(tickets.get(id) ?? [])]));
}

/** 결제 완료된 소개권이 있는 회원(선호 조건을 고를 수 있는가의 "결제 확인"). 쿼리 한 번. */
export async function findPlanHolders(memberIds: number[]): Promise<Set<number>> {
  const rows = await prisma.paymentTicket.findMany({ where: { memberId: { in: memberIds }, ...PLAN_TICKET }, select: { memberId: true }, distinct: ["memberId"] });

  return new Set(rows.map((r) => Number(r.memberId)));
}
