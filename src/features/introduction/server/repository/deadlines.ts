import "server-only";
import { cache } from "react";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { NO_REPLY_DAYS, PREF_SAVE_DAYS, SUSPEND_REASON_NO_REPLY, SUSPEND_REASON_PREF_UNSAVED, type SuspensionCause } from "@/features/introduction/domain/introduction-rules";
import { MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_HOLD, matchTicketDeadline, PAID_MATCH_STATUSES, SUSPEND_REASON_MATCH_UNPAID, type MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { INTRO_RESPONSE, INTRO_RETURN, INTRO_SOURCE, TICKET_KIND, TICKET_STATUS, type IntroReturn } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { getSuspensionPolicy } from "@/features/system/server/repository";
import { getSchema, prisma } from "@/shared/server/prisma";
import { applyHeldTickets, findReturnedMatchTickets, type AppliedTicket } from "@/features/payment/server/repository";

/** 매칭권 미구매·무응답 기한, 소개 반환, 정지. */

/**
 * 매칭권 미구매로 묶인 회원(서로 매칭 희망인데 내 매칭권을 사지 않음). memberIds 가 null 이면 전체에서 찾는다.
 * 저장하지 않고 계산한다(규칙은 src/features/payment/domain/match-ticket.ts). 회원 → 묶임(미구매인 서로 매칭 희망이 하나라도 있으면 미구매).
 */
export async function findMatchTicketHolds(memberIds: number[] | null): Promise<Map<number, MatchTicketHold>> {
  if (memberIds !== null && memberIds.length === 0) {
    return new Map();
  }

  const { unpaid } = await getSuspensionPolicy();

  // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND a.member_id = ANY(${memberIds}::bigint[])`;
  const rows   = await prisma.$queryRaw<{ member_id: bigint }[]>`
    SELECT a.member_id
      FROM ${schema}.match_introductions a
      JOIN ${schema}.match_introductions b ON b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK} AND b.returned_at IS NULL
      JOIN ${schema}.member_accounts m     ON m.id = a.member_id
      JOIN ${schema}.member_accounts t     ON t.id = a.target_id AND t.status NOT IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED})
     WHERE a.response = ${INTRO_RESPONSE.OK}
       AND a.returned_at IS NULL
       AND ((${unpaid} AND NOT m.auto_suspend_exempt) OR GREATEST(a.responded_at, b.responded_at) + make_interval(days => ${MATCH_TICKET_DEADLINE_DAYS}) > now())
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.payment_tickets o
          WHERE o.member_id = a.member_id AND o.kind = ${TICKET_KIND.MATCH} AND o.introduction_id = b.id AND o.status IN (${Prisma.join([...PAID_MATCH_STATUSES])})
       )
     GROUP BY a.member_id
  `;

  return new Map(rows.map((r) => [Number(r.member_id), MATCH_TICKET_HOLD.UNPAID]));
}

/**
 * 매칭권 미구매(매칭권이 지급되지 않음)인 서로 매칭 희망 중 가장 먼저 서로 매칭 희망이 된 시각. 회원 → 시각.
 * 서로 매칭 희망이 된 시각은 두 소개 행 중 나중에 답한 시각이다(저장하지 않고 계산한다). 결제 완료·환불은 빼고, 상대가 탈퇴·정지했으면 뺀다.
 * memberIds 가 null 이면 승인 완료 회원 전체에서 찾는다. 결제 기한 안내와 정지 예약 작업(suspendUnpaidMatchMembers)이 같이 쓴다.
 */
async function findUnpaidMutualSince(memberIds: number[] | null): Promise<Map<number, Date>> {
  if (!(await getSuspensionPolicy()).unpaid) {
    return new Map();
  }

  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND a.member_id = ANY(${memberIds}::bigint[])`;
  const rows   = await prisma.$queryRaw<{ member_id: bigint; since: Date }[]>`
    SELECT a.member_id, MIN(GREATEST(a.responded_at, b.responded_at)) AS since
      FROM ${schema}.match_introductions a
      JOIN ${schema}.match_introductions b ON b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK} AND b.returned_at IS NULL
      JOIN ${schema}.member_accounts m     ON m.id = a.member_id AND m.status = ${MEMBER_STATUS.ACTIVE} AND NOT m.auto_suspend_exempt
      JOIN ${schema}.member_accounts t     ON t.id = a.target_id AND t.status NOT IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED})
     WHERE a.response = ${INTRO_RESPONSE.OK}
       AND a.returned_at IS NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.payment_tickets o
          WHERE o.member_id = a.member_id AND o.kind = ${TICKET_KIND.MATCH} AND o.introduction_id = b.id
            AND o.status IN (${Prisma.join([...PAID_MATCH_STATUSES])})
       )
     GROUP BY a.member_id
  `;

  return new Map(rows.map((r) => [Number(r.member_id), r.since]));
}

/** 매칭권 결제 기한. 미구매인 서로 매칭 희망이 없으면 null. */
export async function getMatchTicketDeadline(memberId: number): Promise<Date | null> {
  const since = (await findUnpaidMutualSince([memberId])).get(memberId);

  return since === undefined ? null : matchTicketDeadline(since);
}

type IntroDb = Pick<typeof prisma, "matchIntroduction">;

/**
 * 회원(memberId)이 정지·탈퇴로 더 이어질 수 없게 됐을 때, 그 회원과 끝나지 않은 다른 회원의 소개를 반환해 그분들의 소개 수를 돌려준다.
 * 정지·탈퇴가 같은 규칙을 쓴다(docs/product/suspend-withdraw.md). 반환된 행은 소개 수 차감에서 빠지고 목록에서 숨기며, 주문 내역에 기록된다.
 * - 대상: 이 회원과 다른 회원 사이의 끝나지 않은 행(양쪽 방향): 아직 답하지 않은 소개, 서로 매칭 희망이 아닌 매칭 희망.
 * - 제외: 서로 매칭 희망인 행(매칭권이 걸려 있다. 산 쪽의 매칭권은 계산으로 자동 반환된다: findReturnedMatchTickets), 매칭권 주문이 있는 행, 이미 반환된 행.
 */
export async function closeIntroductionsWith(db: IntroDb, memberId: number, reason: IntroReturn, now: Date = new Date()): Promise<number> {
  // 서로 매칭 희망 판정은 바꾸기 전에 한 번에 읽는다(내가 ok 한 상대, 나를 ok 한 상대).
  const [mine, theirs] = await Promise.all([
    db.matchIntroduction.findMany({ where: { memberId, response: INTRO_RESPONSE.OK, returnedAt: null }, select: { targetId: true } }),
    db.matchIntroduction.findMany({ where: { targetId: memberId, response: INTRO_RESPONSE.OK, returnedAt: null }, select: { memberId: true } }),
  ]);
  const myOks    = mine.map((r) => r.targetId);
  const theirOks = theirs.map((r) => r.memberId);

  // 1) 다른 회원 → 이 회원: 답 대기, 또는 서로 매칭 희망이 아닌 매칭 희망. 그분들의 소개 수를 돌려준다.
  const toMe = await db.matchIntroduction.updateMany({
    where: { targetId: memberId, returnedAt: null, tickets: { none: {} }, OR: [{ response: INTRO_RESPONSE.NONE }, { response: INTRO_RESPONSE.OK, memberId: { notIn: myOks } }] },
    data:  { returnedAt: now, returnedReason: reason },
  });
  // 2) 이 회원 → 다른 회원: 답 대기, 또는 서로 매칭 희망이 아닌 매칭 희망. 정지가 풀렸을 때 오래된 기한으로 바로 다시 정지되거나(받은 소개 무응답),
  //    상대가 오래된 매칭 희망 때문에 바로 정지되지(나를 선택한 분 무응답) 않게 함께 닫는다. 이 회원의 소개 수도 그만큼 돌아온다.
  const fromMe = await db.matchIntroduction.updateMany({
    where: { memberId, returnedAt: null, tickets: { none: {} }, OR: [{ response: INTRO_RESPONSE.NONE }, { response: INTRO_RESPONSE.OK, targetId: { notIn: theirOks } }] },
    data:  { returnedAt: now, returnedReason: reason },
  });

  return toMe.count + fromMe.count;
}

/**
 * 돌려받은 매칭권(findReturnedMatchTickets)을 그 회원의 다른 매칭권 미구매 서로 매칭 희망에 바로 쓴다(applyHeldTickets).
 * 돌려받은 매칭권이 있는데도 미구매로 묶여 정지되지 않게, 반환이 생기는 때(상대 정지·탈퇴, 결제 기한 경과)에 부른다.
 * partnerIds 가 있으면 그 상대 때문에 돌려받은 회원만, null 이면 돌려받은 매칭권이 있고 지금 미구매로 묶인 회원 전체.
 */
export async function reapplyReturnedTickets(partnerIds: number[] | null): Promise<AppliedTicket[]> {
  const returned = (await findReturnedMatchTickets(null)).filter((r) => partnerIds === null || partnerIds.includes(r.partnerId));
  const holders  = [...new Set(returned.map((r) => r.memberId))];
  const held     = await findMatchTicketHolds(holders);
  const applied: AppliedTicket[] = [];
  for (const id of holders.filter((h) => held.has(h))) {
    applied.push(...(await applyHeldTickets(id)));
  }

  return applied;
}

/**
 * 승인 완료 회원들을 정지하고, 그 회원과 끝나지 않은 소개를 정리한다(closeIntroductionsWith). 정지는 모두 이 함수로 한다.
 * 실제로 정지한 회원을 돌려준다(정지 알림용).
 */
export async function suspendMembers(memberIds: number[], reason: string, mode: "automatic" | "manual" = "automatic"): Promise<number[]> {
  const suspended: number[] = [];

  for (const id of [...new Set(memberIds)]) {
    await prisma.$transaction(async (tx) => {
      const now       = new Date();
      const { count } = await tx.memberAccount.updateMany({ where: { id, status: MEMBER_STATUS.ACTIVE, ...(mode === "automatic" ? { autoSuspendExempt: false } : {}) }, data: { status: MEMBER_STATUS.SUSPENDED, suspendReason: reason, suspendedAt: now } });
      if (count > 0) {
        await tx.memberSession.deleteMany({ where: { memberId: id } });
        suspended.push(id);
        await closeIntroductionsWith(tx, id, INTRO_RETURN.SUSPENDED, now);
      }
    });
  }

  // 정지된 회원과 서로 매칭 희망이었고 매칭권을 샀던 분은 매칭권을 돌려받는다. 다른 미구매 매칭이 있으면 바로 쓴다.
  if (suspended.length > 0) {
    await reapplyReturnedTickets(suspended);
  }

  return suspended;
}

/** 예약 작업: 결제 기한이 지난 매칭권 미구매 회원을 정지하고 사유를 남긴다. 정지한 회원을 돌려준다. */
export async function suspendUnpaidMatchMembers(suspend = true): Promise<{ suspended: number[]; applied: AppliedTicket[] }> {
  // 먼저 기한이 지나 돌려받은 매칭권을 다른 미구매 매칭에 쓴다(돌려받은 매칭권이 있는 분이 미구매로 정지되지 않게).
  const applied = await reapplyReturnedTickets(null);
  if (!suspend) {
    return { suspended: [], applied };
  }

  const cutoff  = Date.now() - MATCH_TICKET_DEADLINE_DAYS * 86_400_000;
  const ids    = [...(await findUnpaidMutualSince(null)).entries()].filter(([, since]) => since.getTime() <= cutoff).map(([id]) => id);

  return { suspended: ids.length === 0 ? [] : await suspendMembers(ids, SUSPEND_REASON_MATCH_UNPAID), applied };
}

/**
 * 선호 조건을 아직 저장하지 않은 승인 완료 회원의 저장 기한 시작 시각(회원 → 시작). 저장하지 않고 계산한다.
 * 시작 = 승인(또는 정지 복구) 시각과 첫 소개권 결제 확인 시각 중 늦은 쪽. 선호 조건은 소개권 결제가 확인돼야 고를 수 있어 결제 전에는 세지 않는다(결제 전 회원은 담기지 않는다).
 * 저장 여부는 member_accounts.pref_picks_saved_at 한 곳(getPrefPickState 의 saved 와 같다). 0개로 저장해도 저장이다.
 * 정지와 기한 알림이 이 한 곳의 판정을 같이 쓴다.
 */
async function findPrefUnsavedSince(): Promise<Map<number, number>> {
  const rows = await prisma.memberAccount.findMany({
    where:  { status: MEMBER_STATUS.ACTIVE, autoSuspendExempt: false, prefPicksSavedAt: null, tickets: { some: { kind: TICKET_KIND.PLAN, status: TICKET_STATUS.CONFIRMED } } },
    select: { id: true, approvedAt: true, createdAt: true, tickets: { where: { kind: TICKET_KIND.PLAN, status: TICKET_STATUS.CONFIRMED }, select: { confirmedAt: true, createdAt: true } } },
  });

  return new Map(rows.map((r) => {
    const paidAt = Math.min(...r.tickets.map((t) => (t.confirmedAt ?? t.createdAt).getTime()));

    return [Number(r.id), Math.max((r.approvedAt ?? r.createdAt).getTime(), paidAt)];
  }));
}

/** 예약 작업: 선호 조건을 PREF_SAVE_DAYS 일 안에 저장하지 않은 회원을 정지하고 사유를 남긴다. 정지한 회원을 돌려준다. */
export async function suspendPrefUnsavedMembers(): Promise<number[]> {
  const cutoff = Date.now() - PREF_SAVE_DAYS * 86_400_000;
  const ids    = [...(await findPrefUnsavedSince()).entries()].filter(([, since]) => since <= cutoff).map(([id]) => id);

  return ids.length === 0 ? [] : suspendMembers(ids, SUSPEND_REASON_PREF_UNSAVED);
}

/** 선호 조건 저장 기한까지 24시간이 남지 않은(23~24시간 남은) 회원. 기한 알림(remind-pref-unsaved)이 매시간 부른다. 1시간 구간이라 매시간 실행하면 회원마다 한 번만 걸린다. */
export async function findMembersNearPrefDeadline(): Promise<number[]> {
  if (!(await getSuspensionPolicy()).pref) {
    return [];
  }

  const now = Date.now();

  return [...(await findPrefUnsavedSince()).entries()]
    .filter(([, since]) => { const left = since + PREF_SAVE_DAYS * 86_400_000 - now; return left > 23 * 3_600_000 && left <= 24 * 3_600_000; })
    .map(([id]) => id);
}

/**
 * 매칭권 결제 기한까지 24시간이 남지 않은(23~24시간 남은) 미구매 회원. 기한 알림 예약 작업(remind-unpaid-match)이 매시간 부른다.
 * 1시간 구간이라 매시간 실행하면 회원마다 한 번만 걸린다(보냈는지 저장하지 않는다).
 */
export async function findMembersNearMatchDeadline(): Promise<number[]> {
  const now  = Date.now();
  const days = MATCH_TICKET_DEADLINE_DAYS * 86_400_000;

  return [...(await findUnpaidMutualSince(null)).entries()]
    .filter(([, since]) => {
      const left = since.getTime() + days - now;
      return left > 23 * 3_600_000 && left <= 24 * 3_600_000;
    })
    .map(([id]) => id);
}

/**
 * 무응답 소개: 내가 매칭 희망(ok)을 보냈는데 상대가 아직 답하지 않은 소개 행(상대→나 행이 없거나 답 대기). 두 회원 모두 승인 완료일 때만.
 * 기한 = 내가 답한 시각(responded_at) + NO_REPLY_DAYS 일. 저장하지 않고 계산한다(규칙: introduction-rules.ts).
 */
async function findNoReplyRows(targetIds: number[] | null = null, includeExempt = false): Promise<{ id: bigint; member_id: bigint; target_id: bigint; responded_at: Date }[]> {
  if (!includeExempt && !(await getSuspensionPolicy()).noReply) {
    return [];
  }

  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = targetIds === null ? Prisma.empty : Prisma.sql`AND a.target_id = ANY(${targetIds}::bigint[])`; // 이 회원들이 답해야 하는 것만

  return prisma.$queryRaw`
    SELECT a.id, a.member_id, a.target_id, a.responded_at
      FROM ${schema}.match_introductions a
      JOIN ${schema}.member_accounts m ON m.id = a.member_id AND m.status = ${MEMBER_STATUS.ACTIVE}
      JOIN ${schema}.member_accounts t ON t.id = a.target_id AND t.status = ${MEMBER_STATUS.ACTIVE}
     WHERE a.response = ${INTRO_RESPONSE.OK}
       AND (${includeExempt} OR NOT t.auto_suspend_exempt)
       AND a.returned_at IS NULL
       AND a.responded_at IS NOT NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.match_introductions b
          WHERE b.member_id = a.target_id AND b.target_id = a.member_id AND b.response <> ${INTRO_RESPONSE.NONE}
       )
       AND NOT EXISTS (SELECT 1 FROM ${schema}.payment_tickets o WHERE o.introduction_id = a.id)
  `;
}

/**
 * 받은 소개 무응답: 운영진이 소개했는데(source=admin) 받은 회원이 아직 답하지 않은 행. 받은 회원이 승인 완료이고, 상대가 탈퇴하지 않았을 때만.
 * 상대가 나를 먼저 매칭 희망했다면 그 소개는 "나를 선택한 분"에서 답하므로 여기서 빼고 그쪽 규칙(상대가 매칭 희망한 시각 기준)을 따른다.
 * 기한은 소개받은 시각(created_at) + NO_REPLY_DAYS 일이다.
 */
async function findReceivedNoReplyRows(memberIds: number[] | null = null, includeExempt = false): Promise<{ id: bigint; member_id: bigint; created_at: Date; auto_suspend_exempt: boolean }[]> {
  if (!includeExempt && !(await getSuspensionPolicy()).noReply) {
    return [];
  }

  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND a.member_id = ANY(${memberIds}::bigint[])`;

  return prisma.$queryRaw`
    SELECT a.id, a.member_id, a.created_at, m.auto_suspend_exempt
      FROM ${schema}.match_introductions a
      JOIN ${schema}.member_accounts m ON m.id = a.member_id AND m.status = ${MEMBER_STATUS.ACTIVE}
      JOIN ${schema}.member_accounts t ON t.id = a.target_id AND t.status NOT IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED})
     WHERE a.response = ${INTRO_RESPONSE.NONE}
       AND (${includeExempt} OR NOT m.auto_suspend_exempt)
       AND a.source = ${INTRO_SOURCE.ADMIN}
       AND a.returned_at IS NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.match_introductions b
          WHERE b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK}
       )
  `;
}

/** 매칭 희망에 대한 답과 기한 처리는 보낸 쪽 행부터 잠근다. 먼저 답한 경우에는 반환·알림 모두 건너뛴다. */
async function passExpiredChoice(row: { id: bigint; member_id: bigint; target_id: bigint }, now: Date): Promise<boolean> {
  const schema   = Prisma.raw(`"${getSchema()}"`);
  const memberId = row.target_id;
  const targetId = row.member_id;

  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: bigint }[]>`
      SELECT a.id FROM ${schema}.match_introductions a
       WHERE a.id = ${row.id} AND a.response = ${INTRO_RESPONSE.OK} AND a.returned_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM ${schema}.payment_tickets o WHERE o.introduction_id = a.id)
       FOR UPDATE
    `;
    if (locked.length === 0) {
      return false;
    }

    const back   = await tx.matchIntroduction.findUnique({ where: { memberId_targetId: { memberId, targetId } }, select: { id: true } });
    const pass   = { response: INTRO_RESPONSE.PASS, respondedAt: now };
    const refund = { returnedAt: now, returnedReason: INTRO_RETURN.NO_REPLY };

    if (back) {
      // 양쪽 모두 운영진 소개를 받았다면 미응답 쪽도 소개 1회를 돌려받는다.
      const { count } = await tx.matchIntroduction.updateMany({
        where: { id: back.id, response: INTRO_RESPONSE.NONE, returnedAt: null },
        data:  { ...pass, ...refund },
      });
      if (count === 0) {
        return false;
      }
    } else {
      await tx.matchIntroduction.create({ data: { memberId, targetId, source: INTRO_SOURCE.REPLY, ...pass } });
    }

    await tx.matchIntroduction.update({ where: { id: row.id }, data: refund });

    return true;
  });
}

/** 정지 여부와 관계없이 만료된 소개만 닫는다. 회원별 면제는 suspendMembers 에서 다시 확인한다. */
export async function expireNoReplyIntroductions(suspend?: boolean) {
  const enforce = suspend ?? (await getSuspensionPolicy()).noReply;
  const cutoff   = Date.now() - NO_REPLY_DAYS * 86_400_000;
  const rows     = (await findNoReplyRows(null, true)).filter((r) => r.responded_at.getTime() <= cutoff);
  const received = (await findReceivedNoReplyRows(null, true)).filter((r) => r.created_at.getTime() <= cutoff);
  const held     = await findMatchTicketHolds([...new Set([...rows.map((r) => Number(r.target_id)), ...received.map((r) => Number(r.member_id))])]);
  const now      = new Date();
  const restored = new Set<number>();
  const updated  = new Set<number>();
  const targets  = new Set<number>();
  let passed     = 0;

  for (const row of rows) {
    if (await passExpiredChoice(row, now)) {
      const id = Number(row.target_id);
      passed++;
      restored.add(Number(row.member_id));
      updated.add(id);
      if (enforce && !held.has(id)) {
        targets.add(id);
      }
    }
  }

  for (const row of received) {
    const id = Number(row.member_id);
    if (held.has(id)) {
      continue;
    }
    if (enforce && !row.auto_suspend_exempt) {
      targets.add(id);
      continue;
    }
    // 상대가 먼저 매칭 희망을 보냈다면 그 시각부터 새로 기한을 세므로 건너뛴다.
    const { count } = await prisma.matchIntroduction.updateMany({
      where: { id: row.id, response: INTRO_RESPONSE.NONE, returnedAt: null, target: { introductions: { none: { targetId: id, response: INTRO_RESPONSE.OK } } } },
      data:  { response: INTRO_RESPONSE.PASS, respondedAt: now, returnedAt: now, returnedReason: INTRO_RETURN.NO_REPLY },
    });
    if (count > 0) {
      passed++;
      updated.add(id);
    }
  }

  const suspended = targets.size > 0 ? await suspendMembers([...targets], SUSPEND_REASON_NO_REPLY) : [];

  return { restored: [...restored], suspended, passed, updated: [...updated] };
}

/** 매칭 희망(나를 선택한 분)·운영진 소개(받은 소개)에 답할 기한까지 24시간이 남지 않은(23~24시간 남은) 회원. 무응답 기한 알림(remind-no-reply)이 매시간 부른다. */
export async function findMembersNearNoReplyDeadline(): Promise<number[]> {
  const now  = Date.now();
  const days = NO_REPLY_DAYS * 86_400_000;

  const soon = (at: Date): boolean => {
    const left = at.getTime() + days - now;
    return left > 23 * 3_600_000 && left <= 24 * 3_600_000;
  };
  const [chosen, received] = await Promise.all([findNoReplyRows(), findReceivedNoReplyRows()]);

  return [...new Set([
    ...chosen.filter((r) => soon(r.responded_at)).map((r) => Number(r.target_id)),
    ...received.filter((r) => soon(r.created_at)).map((r) => Number(r.member_id)),
  ])];
}

/** 회원 화면은 자동 정지 면제 회원에게도 응답 기한을 보여 준다. 매칭권 미구매로 응답할 수 없는 동안은 제외한다. */
export const getMemberDeadline = cache(async (memberId: number): Promise<{ at: Date; cause: SuspensionCause } | null> => {
  return (await findDeadlines([memberId], true)).get(memberId) ?? null;
});

/** 실제 정지 예정만 조회한다. 면제 회원의 자동 패스 기한은 포함하지 않는다. */
export const getSuspensionDeadline = cache(async (memberId: number) => {
  return (await getSuspensionDeadlines([memberId])).get(memberId) ?? null;
});

/** 관리자 목록의 정지 예정 표시는 자동 정지 면제 회원을 제외한다. */
export function getSuspensionDeadlines(memberIds: number[]) {
  return findDeadlines(memberIds, false);
}

async function findDeadlines(memberIds: number[], includeExemptReplies: boolean): Promise<Map<number, { at: Date; cause: SuspensionCause }>> {
  const result = new Map<number, { at: Date; cause: SuspensionCause }>();
  if (memberIds.length === 0) {
    return result;
  }

  const [held, unpaid, chosen, received] = await Promise.all([
    findMatchTicketHolds(memberIds),
    findUnpaidMutualSince(memberIds),
    findNoReplyRows(memberIds, includeExemptReplies),
    findReceivedNoReplyRows(memberIds, includeExemptReplies),
  ]);

  // 매칭권 미구매로 묶였으면 매칭권 기한만 본다.
  for (const id of held.keys()) {
    const since = unpaid.get(id);
    if (since !== undefined) {
      result.set(id, { at: matchTicketDeadline(since), cause: "match_unpaid" });
    }
  }

  const starts = [
    ...chosen.map((r) => ({ id: Number(r.target_id), start: r.responded_at.getTime(), cause: "no_reply_chosen" as const })),
    ...received.map((r) => ({ id: Number(r.member_id), start: r.created_at.getTime(), cause: "no_reply_received" as const })),
  ].sort((a, b) => a.start - b.start);

  for (const s of starts) {
    if (!held.has(s.id) && !result.has(s.id)) {
      result.set(s.id, { at: new Date(s.start + NO_REPLY_DAYS * 86_400_000), cause: s.cause });
    }
  }

  return result;
}

/** 지금 정지 예정인 회원 전체(매칭권 미구매로 묶였거나, 받은 소개·나를 선택한 분에 답할 기한이 진행 중). 회원 목록의 "정지 예정" 필터가 쓴다. 규칙은 getSuspensionDeadlines 와 같다. */
export async function findAtRiskMemberIds(): Promise<Set<number>> {
  const [held, chosen, received] = await Promise.all([findUnpaidMutualSince(null), findNoReplyRows(), findReceivedNoReplyRows()]);

  return new Set([...held.keys(), ...chosen.map((r) => Number(r.target_id)), ...received.map((r) => Number(r.member_id))]);
}

/** 한 회원의 매칭권 묶임. 묶이지 않았으면 null. */
export async function getMatchTicketHold(memberId: number): Promise<MatchTicketHold | null> {
  return (await findMatchTicketHolds([memberId])).get(memberId) ?? null;
}
