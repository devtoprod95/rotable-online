import "server-only";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { MATCH_TICKET_DEADLINE_DAYS, PAID_MATCH_STATUSES, type MatchTicketReturnReason } from "@/features/payment/domain/match-ticket";
import { TICKET_KIND, TICKET_STATUS, INTRO_RESPONSE } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { getSuspensionPolicy } from "@/features/system/server/repository";
import { getSchema, prisma } from "@/shared/server/prisma";
import { sumRevokedByMember } from "./revoked";

/** 매칭권 보유 수·사용·반환과 미구매 대기분 자동 적용. */

export interface MatchTicketBalance {
  granted:   number; // 운영진이 지급한 매칭권 합계(회수한 수 뺀 값)
  used:      number; // 그중 서로 매칭 희망에 쓴 수(결제 완료 상태인 보유분 주문)
  remaining: number;
}

/**
 * 돌려받은 매칭권: 내가 보유분으로 산(결제 완료) 매칭권 중, 상대가 매칭권을 사지 않은 채 연결이 끝난 것.
 * 끝난 경우 = 상대가 정지·탈퇴함, 또는 서로 매칭 희망이 된 뒤 MATCH_TICKET_DEADLINE_DAYS 일이 지남. 규칙의 원본은 match-ticket.ts 의 설명.
 * 저장하지 않고 계산한다. 그래서 상대가 기한 안에 사면 다시 연결된 것으로 보고, 보유 매칭권 계산(getMatchTicketBalance·applyHeldTickets)이 이 주문을 "쓴 것"에서 뺀다.
 * memberIds 가 null 이면 전체에서 찾는다.
 */
export interface ReturnedMatchTicket {
  orderId:    number;
  memberId:   number;
  purchaseId: number;
  partnerId:  number;
  reason:     MatchTicketReturnReason;
  returnedAt: Date;
}

export async function findReturnedMatchTickets(memberIds: number[] | null): Promise<ReturnedMatchTicket[]> {
  if (memberIds !== null && memberIds.length === 0) {
    return [];
  }

  // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
  // b = 상대가 나를 매칭 희망한 행(내 매칭권 주문이 가리킴), a = 내가 상대를 매칭 희망한 행(상대의 매칭권 주문이 가리킴).
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND o.member_id = ANY(${memberIds}::bigint[])`;
  const rows   = await prisma.$queryRaw<{ order_id: bigint; member_id: bigint; purchase_id: bigint; partner_id: bigint; partner_status: string; deadline: Date; closed_at: Date | null }[]>`
    SELECT o.id AS order_id, o.member_id, o.purchase_id, b.member_id AS partner_id, t.status AS partner_status,
           GREATEST(a.responded_at, b.responded_at) + make_interval(days => ${MATCH_TICKET_DEADLINE_DAYS}) AS deadline,
           COALESCE(t.withdrawn_at, t.suspended_at) AS closed_at
      FROM ${schema}.payment_tickets o
      JOIN ${schema}.match_introductions b ON b.id = o.introduction_id
      JOIN ${schema}.match_introductions a ON a.member_id = b.target_id AND a.target_id = b.member_id AND a.response = ${INTRO_RESPONSE.OK}
      JOIN ${schema}.member_accounts t     ON t.id = b.member_id
     WHERE o.kind = ${TICKET_KIND.MATCH}
       AND o.status = ${TICKET_STATUS.CONFIRMED}
       AND o.purchase_id IS NOT NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.payment_tickets p
          WHERE p.member_id = b.member_id AND p.kind = ${TICKET_KIND.MATCH} AND p.introduction_id = a.id AND p.status IN (${Prisma.join([...PAID_MATCH_STATUSES])})
       )
       AND (t.status IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED}) OR GREATEST(a.responded_at, b.responded_at) + make_interval(days => ${MATCH_TICKET_DEADLINE_DAYS}) <= now())
  `;

  return rows.map((r) => {
    const closed = r.partner_status === MEMBER_STATUS.WITHDRAWN || r.partner_status === MEMBER_STATUS.SUSPENDED;
    const at     = closed && r.closed_at !== null && r.closed_at < r.deadline ? r.closed_at : r.deadline;

    return {
      orderId:    Number(r.order_id),
      memberId:   Number(r.member_id),
      purchaseId: Number(r.purchase_id),
      partnerId:  Number(r.partner_id),
      reason:     closed && at !== r.deadline ? (r.partner_status === MEMBER_STATUS.WITHDRAWN ? "withdrawn" : "suspended") : "unpaid",
      returnedAt: at,
    };
  });
}

/**
 * 보유 매칭권. 저장하지 않고 계산한다: (지급 합계 - 회수 합계) - 쓴 수. 환불해도 한 장이 돌아온다.
 * 쓴 수 = 보유분으로 처리된 결제 완료 매칭권 주문 - 돌려받은 매칭권(findReturnedMatchTickets).
 */
export async function getMatchTicketBalance(memberId: number): Promise<MatchTicketBalance> {
  const [sum, revoked, paid, returned] = await Promise.all([
    prisma.paymentPurchase.aggregate({ where: { memberId, kind: TICKET_KIND.MATCH }, _sum: { quantity: true } }),
    sumRevokedByMember(TICKET_KIND.MATCH, [memberId]),
    prisma.paymentTicket.count({ where: { memberId, kind: TICKET_KIND.MATCH, status: TICKET_STATUS.CONFIRMED, purchaseId: { not: null } } }),
    findReturnedMatchTickets([memberId]),
  ]);
  const granted = (sum._sum.quantity ?? 0) - (revoked.get(memberId) ?? 0);
  const used    = paid - returned.length;

  return { granted, used, remaining: Math.max(0, granted - used) };
}

/**
 * 보유 매칭권을 쓴다. 서로 매칭 희망인데 내 매칭권 결제가 없는 소개(오래된 순)마다 보유분 한 장으로 0원·결제 완료 주문을 만든다.
 * 쓴 매칭(상대)을 돌려준다.
 * 서로 매칭 희망이 된 직후와 매칭권을 지급한 직후에 부른다. 여러 번 불러도 같은 소개에 두 번 쓰지 않는다.
 */
/** 보유 매칭권이 쓰인 서로 매칭 희망 한 건(memberId 의 매칭권이 partnerId 와의 매칭에 쓰였다). 알림을 고를 때 쓴다(notifyAppliedTickets). */
export interface AppliedTicket {
  memberId:  number;
  partnerId: number;
}

export async function applyHeldTickets(memberId: number): Promise<AppliedTicket[]> {
  const { unpaid } = await getSuspensionPolicy();

  return prisma.$transaction(async (tx) => {
    const member = await tx.memberAccount.findUnique({ where: { id: memberId }, select: { status: true, autoSuspendExempt: true } });
    if (member?.status !== MEMBER_STATUS.ACTIVE) {
      return [];
    }

    const grants = await tx.paymentPurchase.findMany({
      where:   { memberId, kind: TICKET_KIND.MATCH },
      orderBy: { id: "asc" },
      select:  { id: true, quantity: true, revocation: { select: { quantity: true } }, _count: { select: { tickets: { where: { status: TICKET_STATUS.CONFIRMED } } } } },
    });
    // 돌려받은 매칭권(상대가 사지 않아 끝난 연결)은 그 지급분에 다시 남은 것으로 센다.
    const back = new Map<number, number>();
    (await findReturnedMatchTickets([memberId])).forEach((r) => back.set(r.purchaseId, (back.get(r.purchaseId) ?? 0) + 1));
    // 회수한 수는 그 지급분에서 뺀다. 회수 때 보유 수를 확인하므로 전체로는 음수가 되지 않지만, 장이 쓰인 지급분과 회수한 지급분이 달라 한 지급분만 보면 음수일 수 있어 전체 남은 수로 한도를 둔다.
    const net   = grants.map((g) => ({ id: g.id, left: g.quantity - (g.revocation?.quantity ?? 0) - g._count.tickets + (back.get(Number(g.id)) ?? 0) }));
    const free  = net.filter((g) => g.left > 0);
    const left  = Math.min(free.reduce((sum, g) => sum + g.left, 0), Math.max(0, net.reduce((sum, g) => sum + g.left, 0)));
    if (left === 0) {
      return [];
    }

    // 상대가 나를 매칭 희망한 행(b)마다 나도 상대를 매칭 희망했고, 내 매칭권이 결제 완료·환불이 아닌 것. 상대가 탈퇴·정지했으면 뺀다.
    // 면제 회원의 기한이 끝난 건은 건너뛴다. 일반 회원의 정지 복구 시 보유분 처리 규칙은 유지한다.
    const cutoff = new Date(Date.now() - MATCH_TICKET_DEADLINE_DAYS * 86_400_000);
    const intros = await tx.matchIntroduction.findMany({
      where: {
        OR: member.autoSuspendExempt || !unpaid ? [
          { respondedAt: { gt: cutoff } },
          { member: { introducedTo: { some: { memberId, response: INTRO_RESPONSE.OK, returnedAt: null, respondedAt: { gt: cutoff } } } } },
        ] : undefined,
        targetId:   memberId,
        response:   INTRO_RESPONSE.OK,
        returnedAt: null,
        member:     { status: { notIn: [MEMBER_STATUS.WITHDRAWN, MEMBER_STATUS.SUSPENDED] }, introducedTo: { some: { memberId, response: INTRO_RESPONSE.OK, returnedAt: null } } },
        tickets:     { none: { memberId, kind: TICKET_KIND.MATCH, status: { in: [...PAID_MATCH_STATUSES] } } },
      },
      orderBy: [{ respondedAt: "asc" }, { id: "asc" }],
      take:    left,
      select:  { id: true, memberId: true },
    });

    const now = new Date();
    for (const intro of intros) {
      const grant = free[0];

      await tx.paymentTicket.create({ data: { memberId, kind: TICKET_KIND.MATCH, introductionId: intro.id, purchaseId: grant.id, status: TICKET_STATUS.CONFIRMED, confirmedAt: now } });

      grant.left -= 1;
      if (grant.left === 0) {
        free.shift();
      }
    }

    return intros.map((intro) => ({ memberId, partnerId: Number(intro.memberId) }));
  });
}

/** partnerId 와의 서로 매칭 희망에서 memberId 의 매칭권이 확인됐는가(결제 완료). memberId 의 주문은 partnerId→memberId 소개 행을 가리킨다. */
export async function isMatchPaid(memberId: number, partnerId: number): Promise<boolean> {
  const count = await prisma.paymentTicket.count({
    where: { memberId, kind: TICKET_KIND.MATCH, status: TICKET_STATUS.CONFIRMED, introduction: { memberId: partnerId, targetId: memberId } },
  });

  return count > 0;
}

/** 보유 매칭권이 1장 이상인 회원(getMatchTicketBalance 와 같은 계산을 전체 회원에 대해 한 번에). 회원 목록의 "보유 매칭권" 필터가 쓴다. */
export async function findMemberIdsWithMatchTickets(): Promise<Set<number>> {
  const [granted, revoked, used] = await Promise.all([
    prisma.paymentPurchase.groupBy({ by: ["memberId"], where: { kind: TICKET_KIND.MATCH }, _sum: { quantity: true } }),
    sumRevokedByMember(TICKET_KIND.MATCH, null),
    prisma.paymentTicket.groupBy({ by: ["memberId"], where: { kind: TICKET_KIND.MATCH, status: TICKET_STATUS.CONFIRMED, purchaseId: { not: null } }, _count: { _all: true } }),
  ]);
  const usedBy = new Map(used.map((r) => [Number(r.memberId), r._count._all]));

  return new Set(granted.filter((g) => (g._sum.quantity ?? 0) - (revoked.get(Number(g.memberId)) ?? 0) - (usedBy.get(Number(g.memberId)) ?? 0) > 0).map((g) => Number(g.memberId)));
}

/** 여러 회원의 보유 매칭권 수(getMatchTicketBalance 의 remaining 과 같은 계산). 회원 목록 한 쪽에 쓴다. */
export async function getMatchTicketBalances(memberIds: number[]): Promise<Map<number, number>> {
  if (memberIds.length === 0) {
    return new Map();
  }

  const [granted, revoked, used, returned] = await Promise.all([
    prisma.paymentPurchase.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: TICKET_KIND.MATCH }, _sum: { quantity: true } }),
    sumRevokedByMember(TICKET_KIND.MATCH, memberIds),
    prisma.paymentTicket.groupBy({ by: ["memberId"], where: { memberId: { in: memberIds }, kind: TICKET_KIND.MATCH, status: TICKET_STATUS.CONFIRMED, purchaseId: { not: null } }, _count: { _all: true } }),
    findReturnedMatchTickets(memberIds),
  ]);
  const backBy = new Map<number, number>();
  returned.forEach((r) => backBy.set(r.memberId, (backBy.get(r.memberId) ?? 0) + 1));
  const usedBy = new Map(used.map((r) => [Number(r.memberId), r._count._all - (backBy.get(Number(r.memberId)) ?? 0)]));

  return new Map(granted.map((g) => [Number(g.memberId), Math.max(0, (g._sum.quantity ?? 0) - (revoked.get(Number(g.memberId)) ?? 0) - (usedBy.get(Number(g.memberId)) ?? 0))]));
}
