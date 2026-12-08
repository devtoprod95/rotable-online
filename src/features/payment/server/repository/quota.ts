import "server-only";
import { ORDER_KIND, ORDER_STATUS, INTRO_SOURCE } from "@/features/payment/domain/payment";
import { prisma } from "@/shared/server/prisma";

/** 소개 수(받을 수 있는 수·남은 수)와 지금 쓰는 이용권. */

export interface Quota {
  granted:   number; // 받을 수 있는 소개 수 = 결제 완료된 이용권의 소개 수 합
  used:      number; // 지금까지 소개받은 수
  remaining: number;
}

type Db = Pick<typeof prisma, "paymentOrder" | "matchIntroduction">;

/** 소개 수 계산 결과에 마지막으로 소개받은 시각을 더한 것(회원 목록의 "소개 필요" 판정용). NULL = 소개받은 적 없음. */
export interface MemberQuota extends Quota {
  lastIntroAt: Date | null;
}

/**
 * 소개 수 계산. 판정 규칙은 여기 한 곳이다(회원 화면·관리자 화면·소개 만들기 트랜잭션·회원 목록이 같이 쓴다). db 에 트랜잭션을 넘길 수 있다.
 * 받을 수 있는 수 = 결제 완료된 이용권 주문의 profile_count 합(운영진 지급 이용권도 같은 주문), 남은 수 = 받을 수 있는 수 - 소개받은 건수(반환된 소개 제외).
 * 여러 회원을 한 번에 계산한다(테이블마다 groupBy 한 번). 마지막 소개 시각은 match_introductions 의 가장 최근 created_at 이다.
 */
export async function computeQuotas(db: Db, memberIds: number[]): Promise<Map<number, MemberQuota>> {
  const result = new Map<number, MemberQuota>(memberIds.map((id) => [id, { granted: 0, used: 0, remaining: 0, lastIntroAt: null }]));
  if (memberIds.length === 0) {
    return result;
  }

  const [plans, used] = await Promise.all([
    db.paymentOrder.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED }, _sum: { profileCount: true } }),
    // 나를 선택한 분에게 직접 답한 행(source=reply)은 운영진 소개가 아니라서 세지 않는다.
    db.matchIntroduction.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, source: INTRO_SOURCE.ADMIN, returnedAt: null }, _count: { _all: true }, _max: { createdAt: true } }),
  ]);

  const planSum = new Map(plans.map((r) => [Number(r.memberId), r._sum.profileCount ?? 0]));
  const usedBy  = new Map(used.map((r) => [Number(r.memberId), { count: r._count._all, last: r._max.createdAt }]));

  for (const id of memberIds) {
    const granted  = planSum.get(id) ?? 0;
    const usedRow  = usedBy.get(id);
    const count    = usedRow?.count ?? 0;

    result.set(id, { granted, used: count, remaining: Math.max(0, granted - count), lastIntroAt: usedRow?.last ?? null });
  }

  return result;
}

export async function computeQuota(db: Db, memberId: number): Promise<Quota> {
  const { granted, used, remaining } = (await computeQuotas(db, [memberId])).get(memberId)!;

  return { granted, used, remaining };
}

export const getQuota = (memberId: number): Promise<Quota> => computeQuota(prisma, memberId);

/**
 * 이용권 한 장(결제 완료된 이용권 주문). 이용권마다 소개 수와 선호 조건 추가 개수가 따로 움직인다.
 * 소개는 먼저 받은 이용권부터 차례로 쓴다(저장하지 않고 소개받은 건수를 오래된 이용권부터 채워 계산한다).
 */
export interface PlanTicket {
  orderId:   number;
  name:      string;
  total:     number;  // 이 이용권의 소개 수
  remaining: number;  // 이 이용권에 남은 소개 수
  pickCount: number;  // 이 이용권과 함께 받은 선호 조건 추가 개수
  reason:    string | null; // 운영진이 지급한 이용권의 명목. NULL = 회원이 직접 산 이용권
  active:    boolean; // 지금 쓰는 이용권(남은 소개가 있는 가장 오래된 것)
}

/** 결제 완료된 이용권 목록(받은 순). 지금 쓰는 이용권이 없으면(모두 소진) 가장 최근 이용권을 active 로 본다. */
export async function listPlanTickets(memberId: number): Promise<PlanTicket[]> {
  const [orders, used] = await Promise.all([
    prisma.paymentOrder.findMany({
      where:   { memberId, kind: ORDER_KIND.PLAN, status: ORDER_STATUS.CONFIRMED },
      orderBy: [{ confirmedAt: "asc" }, { id: "asc" }],
      select:  { id: true, profileCount: true, pickCount: true, plan: { select: { name: true } }, grant: { select: { reason: true } } },
    }),
    prisma.matchIntroduction.count({ where: { memberId, source: INTRO_SOURCE.ADMIN, returnedAt: null } }), // 반환된 소개는 소개 수를 쓰지 않는다
  ]);

  let left = used;
  const tickets = orders.map((o) => {
    const consumed = Math.min(left, o.profileCount);

    left -= consumed;

    return { orderId: Number(o.id), name: o.plan?.name ?? "", total: o.profileCount, remaining: o.profileCount - consumed, pickCount: o.pickCount, reason: o.grant?.reason ?? null, active: false };
  });

  const current = tickets.find((t) => t.remaining > 0) ?? tickets[tickets.length - 1];
  if (current) {
    current.active = true;
  }

  return tickets;
}

/** 지금 쓰는 이용권에 남은 소개 수. 이용권이 없으면 0. 운영진은 한 번에 이 수까지만 소개한다(다음 이용권은 선호 조건 개수가 다를 수 있어 따로 소개한다). */
export async function getActiveTicketRemaining(memberId: number): Promise<number> {
  return (await listPlanTickets(memberId)).find((t) => t.active)?.remaining ?? 0;
}

export interface CurrentPlan {
  name:      string;
  pickCount: number; // 지금 쓰는 이용권의 선호 조건 추가 개수
}

/** 지금 이용권: 지금 쓰는 이용권(listPlanTickets 의 active). 없으면 null. 선호 조건을 고를 수 있는 개수도 이 이용권으로 정한다. */
export async function getCurrentPlan(memberId: number): Promise<CurrentPlan | null> {
  const current = (await listPlanTickets(memberId)).find((t) => t.active);

  return current ? { name: current.name, pickCount: current.pickCount } : null;
}
