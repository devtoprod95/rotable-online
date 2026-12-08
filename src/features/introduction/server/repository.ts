import "server-only";
import { cache } from "react";
import { MEMBER_STATUS, PHOTO_KIND, WITHDRAWN_NAME, type Gender, type PhotoKind } from "@/features/member/domain/member-options";
import { NO_REPLY_DAYS, SUSPEND_REASON_NO_REPLY, makeCandidateComparer, mineVisibleSince, rankCandidate, type SuspensionCause, recommendCount } from "@/features/introduction/domain/introduction-rules";
import { getRecommendSettings } from "@/features/introduction/server/recommend-settings";
import { PREF_ITEMS, activePrefItems, type ActivePrefItem } from "@/features/member/domain/pref-items";
import { holdOf, isMutualVisible, MATCH_TICKET_DEADLINE_DAYS, MATCH_TICKET_HOLD, matchTicketDeadline, PAID_MATCH_STATUSES, SUSPEND_REASON_MATCH_UNPAID, type MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { INTRO_RESPONSE, INTRO_RETURN, INTRO_SOURCE, ORDER_KIND, ORDER_STATUS, type IntroResponse, type IntroReturn, type OrderStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { clampPage } from "@/shared/lib/pagination";
import { getSchema, prisma } from "@/shared/server/prisma";
import { addChosenScore } from "@/features/introduction/server/score-repository";
import { searchTermWhere, splitSearchTerms } from "@/features/member/server/member-search";
import { applyHeldTickets, computeQuota, findReturnedMatchTickets, getActiveTicketRemaining, type AppliedTicket } from "@/features/payment/server/repository";

/**
 * 소개 저장소(Prisma). 테이블명(match_*)은 prisma/schema.prisma 의 @@map 한 곳에서만 선언한다.
 * 소개 1행 = member 에게 target 을 소개한 것(source=reply 는 나를 선택한 분에게 회원이 직접 답한 행). 서로 매칭 희망은 저장하지 않고 양쪽 행의 response 가 모두 ok 인가로 판정한다.
 * 회원에게 내보내는 프로필에는 연락처(휴대폰)와 신분증·직업 증명 사진을 넣지 않는다.
 */

/** 소개받은 상대의 공개 프로필. */
export interface IntroProfile {
  memberId:       number;
  name:           string;
  gender:         Gender;
  birthYear:      number;
  height:         number;
  job:            string;
  region:         string;
  regionDetail:   string;
  mbti:           string;
  isSmoker:       boolean;
  drinkFrequency: string;
  religion:       string;
  hobbies:        string[];
  // 학력·연봉·자산·자차·자가: 본인이 공개한 항목만 값이 있다. null = 비공개(소개 화면에서 항목째 숨긴다). 규칙은 src/features/member/domain/profile-visibility.ts
  educationLevel: number | null;
  assetLevel:     number | null;  // 표시 이름은 ASSET_OPTIONS
  incomeLevel:    number | null;  // 표시 이름은 INCOME_OPTIONS
  hasCar:         boolean | null;
  ownsHome:       boolean | null;
  personality:    string; // 소개 문항(PROFILE_TEXT_FIELDS). charm 은 044 이전 가입자면 빈 값
  charm:          string;
  idealType:      string;
  photos:         { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서
}

/** 새로 도착한 소개. 상대가 탈퇴했으면 profile 은 null(화면에 "탈퇴 회원"으로 보이고, 패스로만 정리할 수 있다). */
export interface NewIntroduction {
  id:        number;
  profile:   IntroProfile | null;
  isNew:     boolean; // 아직 매칭 탭에서 확인하지 않음(홈에 N 표시)
  createdAt: Date;    // 소개받은 시각(무응답 기한 계산용, noReplyDeadline)
}

/**
 * 나를 선택한 분. 매칭권을 살지 정할 수 있도록 결제 전에도 받은 소개와 같은 프로필(사진 포함)을 보여 준다.
 * 두 분 모두 매칭권 결제가 확인되면(confirmed) 서로의 휴대폰 번호를 보여 준다(partnerPhone).
 * 상대가 탈퇴했으면 withdrawn 이 true 이고 나이·지역·프로필은 없다(화면에 "탈퇴 회원"). 매칭권도 살 수 없다.
 */
export interface ChosenMe {
  id:               number;                 // 상대가 나를 OK 한 소개 행(매칭권 주문의 introduction_id)
  isNew:            boolean;                // 아직 매칭 탭에서 확인하지 않음(홈에 N 표시)
  withdrawn:        boolean;
  birthYear:        number;                 // 탈퇴했으면 0
  region:           string;                 // 탈퇴했으면 빈 문자열
  mutual:           boolean;                // 나도 상대에게 OK 했는가(서로 OK)
  orderId:          number | null;          // 취소되지 않은 매칭권 주문
  orderStatus:      OrderStatus | null;     // 내 매칭권 주문(취소 제외)의 상태
  paid:             boolean;                // 내 매칭권 결제가 확인됨
  partnerPaid:      boolean;                // 상대도 매칭권 결제가 확인됨(둘 다 사야 연결된다)
  partnerPhone:     string | null;          // 상대 휴대폰 번호(숫자만). 두 분 모두 결제가 확인된(confirmed) 서로 매칭 희망일 때만 채운다. NULL = 아직 공개하지 않음(원본은 member_accounts.phone)
  revealedAt:       Date | null;            // 연락처가 공개된 시각(두 분 중 나중에 결제가 확인된 시각). NULL = 아직 공개하지 않음. 목록 표시 기간은 isMutualVisible
  partnerSuspended: boolean;                // 상대가 정지됨(매칭권 미구매 등). 이 매칭으로는 연결되지 않는다
  ticketReturnedAt: Date | null;            // 내 매칭권을 자동으로 돌려받은 시각(상대가 사지 않은 채 연결이 끝남, findReturnedMatchTickets). NULL = 돌려받지 않음
  hold:             MatchTicketHold | null; // 서로 매칭 희망인데 내가 아직 사지 않음(매칭권 미구매)
  chosenAt:         Date | null;            // 상대가 나에게 매칭 희망을 보낸 시각(무응답 기한 계산용, noReplyDeadline)
  mutualAt:         Date | null;            // 서로 매칭 희망이 된 시각(두 분 중 나중에 답한 시각). 매칭권 결제 기한(matchTicketDeadline)의 시작. 서로 매칭 희망이 아니면 NULL
  profile:          IntroProfile | null;    // 탈퇴했으면 null
}

const PROFILE_INCLUDE = {
  profile: true,
  photos:  { where: { kind: { in: [PHOTO_KIND.FACE, PHOTO_KIND.STYLE] } }, orderBy: [{ kind: "asc" as const }, { sortOrder: "asc" as const }] },
} satisfies Prisma.MemberAccountInclude;

type AccountWithProfile = Prisma.MemberAccountGetPayload<{ include: typeof PROFILE_INCLUDE }>;

function toIntroProfile(account: AccountWithProfile): IntroProfile | null {
  const p = account.profile;
  if (p === null) {
    return null;
  }

  // 비공개 항목은 값을 빼고 보낸다(화면에서 숨기기만 하면 브라우저로 값이 넘어간다).
  const shown = new Set<string>(p.publicFields);

  return {
    memberId:       Number(account.id),
    name:           p.name,
    gender:         p.gender as Gender,
    birthYear:      p.birthYear,
    height:         p.height,
    job:            p.job,
    region:         p.region,
    regionDetail:   p.regionDetail,
    mbti:           p.mbti,
    isSmoker:       p.isSmoker,
    drinkFrequency: p.drinkFrequency,
    religion:       p.religion,
    hobbies:        p.hobbies,
    educationLevel: shown.has("education") ? p.educationLevel : null,
    assetLevel:     shown.has("asset") ? p.assetLevel : null,
    incomeLevel:    shown.has("income") ? p.incomeLevel : null,
    hasCar:         shown.has("car") ? p.hasCar : null,
    ownsHome:       shown.has("home") ? p.ownsHome : null,
    personality:    p.personality,
    charm:          p.charm,
    idealType:      p.idealType,
    photos:         account.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
  };
}

/** 새로 도착한 소개: 내가 아직 답하지 않은 소개. 최근에 받은 순. 한 사람은 한 탭에만 나오도록, 나를 먼저 매칭 희망한 분은 뺀다(나를 선택한 분 탭). */
export async function listNewIntroductions(memberId: number): Promise<NewIntroduction[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId, returnedAt: null, response: INTRO_RESPONSE.NONE, target: { introductions: { none: { targetId: memberId, response: INTRO_RESPONSE.OK } } } }, // 나를 먼저 매칭 희망한 분은 나를 선택한 분 탭에서 답한다. 그 매칭 희망이 반환(무응답)됐어도 이 짝은 끝난 것이라 다시 보여 주지 않는다
    include: { target: { include: PROFILE_INCLUDE } },
    orderBy: { id: "desc" },
  });

  return rows.flatMap((row) => {
    const profile = toIntroProfile(row.target);

    // 프로필이 없는 것은 탈퇴한 회원뿐이다(가입은 프로필과 함께 만들어진다).
    return profile || row.target.status === MEMBER_STATUS.WITHDRAWN ? [{ id: Number(row.id), profile, isNew: row.seenAt === null, createdAt: row.createdAt }] : [];
  });
}

/**
 * 나를 선택한 분: 나를 매칭 희망한 소개 행들(내가 패스한 분은 뺀다). 매칭권 구매 여부와 관계없이 프로필 전체를 돌려준다.
 * mutual 이면 서로 매칭 희망 탭, 아니면 나를 선택한 분 탭에 나온다.
 */
export async function listChosenMe(memberId: number): Promise<ChosenMe[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK },
    include: {
      member: { include: PROFILE_INCLUDE },
      orders: { where: { memberId, kind: ORDER_KIND.MATCH }, orderBy: { id: "desc" }, take: 1 },
    },
    orderBy: { id: "desc" },
  });

  // 내가 상대에게 보낸 행: ok 면 서로 매칭 희망, pass 면 목록에서 뺀다. 상대의 매칭권은 내 행을 가리킨다.
  const mine = await prisma.matchIntroduction.findMany({
    where:  { memberId, returnedAt: null, targetId: { in: rows.map((r) => r.memberId) }, response: { not: INTRO_RESPONSE.NONE } },
    select: { id: true, targetId: true, response: true, respondedAt: true, orders: { where: { kind: ORDER_KIND.MATCH, status: { in: [...PAID_MATCH_STATUSES] } }, select: { id: true, status: true, confirmedAt: true } } },
  });
  const myRow    = new Map(mine.map((m) => [Number(m.targetId), m]));
  const returned = new Map((await findReturnedMatchTickets([memberId])).map((r) => [r.orderId, r.returnedAt]));

  return rows.flatMap((row) => {
    const profile   = toIntroProfile(row.member);
    const withdrawn = row.member.status === MEMBER_STATUS.WITHDRAWN;
    const back      = myRow.get(Number(row.memberId));
    if ((profile === null && !withdrawn) || back?.response === INTRO_RESPONSE.PASS) {
      return [];
    }

    // 정지된 분이 보낸 매칭 희망은 서로 매칭 희망이 아니면 보여 주지 않는다(답해도 이어지지 않는다). 서로 매칭 희망이면 연결 불가 안내를 위해 남긴다.
    if (row.member.status === MEMBER_STATUS.SUSPENDED && back?.response !== INTRO_RESPONSE.OK) {
      return [];
    }

    const order       = row.orders[0];
    const orderStatus = order ? (order.status as OrderStatus) : null;
    const mutual      = back?.response === INTRO_RESPONSE.OK;
    const suspended   = row.member.status === MEMBER_STATUS.SUSPENDED;
    const partnerPay  = back?.orders.find((o) => o.status === ORDER_STATUS.CONFIRMED);
    const bothPaid    = mutual && !withdrawn && !suspended && orderStatus === ORDER_STATUS.CONFIRMED && partnerPay !== undefined;
    const revealedAt  = bothPaid && order.confirmedAt !== null && partnerPay.confirmedAt !== null
      ? new Date(Math.max(order.confirmedAt.getTime(), partnerPay.confirmedAt.getTime()))
      : null;

    return [{
      id:               Number(row.id),
      isNew:            row.chosenSeenAt === null,
      withdrawn,
      birthYear:        profile?.birthYear ?? 0,
      region:           profile?.region ?? "",
      mutual,
      orderId:          order ? Number(order.id) : null,
      orderStatus,
      paid:             orderStatus === ORDER_STATUS.CONFIRMED,
      partnerPaid:      (back?.orders.length ?? 0) > 0,
      partnerPhone:     bothPaid ? row.member.phone : null,
      revealedAt,
      partnerSuspended: suspended,
      ticketReturnedAt: order ? (returned.get(Number(order.id)) ?? null) : null,
      hold:             mutual && !withdrawn && !suspended ? holdOf(orderStatus) : null,
      chosenAt:         row.respondedAt,
      mutualAt:         mutual && row.respondedAt !== null && back?.respondedAt != null ? new Date(Math.max(row.respondedAt.getTime(), back.respondedAt.getTime())) : null,
      profile,
    }];
  });
}

/** 목록에 보여 줄 서로 매칭 희망. 연락처가 공개되거나 매칭권을 돌려받은 지 3일이 지난 것과, 상대가 정지·탈퇴했는데 내가 결제하지 않은 것은 뺀다. 홈·매칭 탭·탭 숫자가 같이 쓴다. */
export async function listVisibleMutuals(memberId: number): Promise<ChosenMe[]> {
  const now = new Date();

  // 상대가 정지·탈퇴해 이어질 수 없는 서로 매칭 희망은, 내가 매칭권을 샀던 경우에만 "돌려받았어요" 안내로 남긴다(그 밖에는 끝난 짝이라 숨긴다).
  // 돌려받은 안내도 연락처 공개와 같은 기간(MUTUAL_VISIBLE_DAYS)만 보여 준다.
  return (await listChosenMe(memberId)).filter((c) => c.mutual && isMutualVisible(c.revealedAt, now) && isMutualVisible(c.ticketReturnedAt, now) && (c.paid || !(c.withdrawn || c.partnerSuspended)));
}

/**
 * 매칭권 미구매로 묶인 회원(서로 매칭 희망인데 내 매칭권을 사지 않음). memberIds 가 null 이면 전체에서 찾는다.
 * 저장하지 않고 계산한다(규칙은 src/features/payment/domain/match-ticket.ts). 회원 → 묶임(미구매인 서로 매칭 희망이 하나라도 있으면 미구매).
 */
export async function findMatchTicketHolds(memberIds: number[] | null): Promise<Map<number, MatchTicketHold>> {
  if (memberIds !== null && memberIds.length === 0) {
    return new Map();
  }

  // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND a.member_id = ANY(${memberIds}::bigint[])`;
  const rows   = await prisma.$queryRaw<{ member_id: bigint }[]>`
    SELECT a.member_id
      FROM ${schema}.match_introductions a
      JOIN ${schema}.match_introductions b ON b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK} AND b.returned_at IS NULL
      JOIN ${schema}.member_accounts t     ON t.id = a.target_id AND t.status NOT IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED})
     WHERE a.response = ${INTRO_RESPONSE.OK}
       AND a.returned_at IS NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.payment_orders o
          WHERE o.member_id = a.member_id AND o.kind = ${ORDER_KIND.MATCH} AND o.introduction_id = b.id AND o.status IN (${Prisma.join([...PAID_MATCH_STATUSES])})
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
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND a.member_id = ANY(${memberIds}::bigint[])`;
  const rows   = await prisma.$queryRaw<{ member_id: bigint; since: Date }[]>`
    SELECT a.member_id, MIN(GREATEST(a.responded_at, b.responded_at)) AS since
      FROM ${schema}.match_introductions a
      JOIN ${schema}.match_introductions b ON b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK} AND b.returned_at IS NULL
      JOIN ${schema}.member_accounts m     ON m.id = a.member_id AND m.status = ${MEMBER_STATUS.ACTIVE}
      JOIN ${schema}.member_accounts t     ON t.id = a.target_id AND t.status NOT IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED})
     WHERE a.response = ${INTRO_RESPONSE.OK}
       AND a.returned_at IS NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.payment_orders o
          WHERE o.member_id = a.member_id AND o.kind = ${ORDER_KIND.MATCH} AND o.introduction_id = b.id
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
    where: { targetId: memberId, returnedAt: null, orders: { none: {} }, OR: [{ response: INTRO_RESPONSE.NONE }, { response: INTRO_RESPONSE.OK, memberId: { notIn: myOks } }] },
    data:  { returnedAt: now, returnedReason: reason },
  });
  // 2) 이 회원 → 다른 회원: 답 대기, 또는 서로 매칭 희망이 아닌 매칭 희망. 정지가 풀렸을 때 오래된 기한으로 바로 다시 정지되거나(받은 소개 무응답),
  //    상대가 오래된 매칭 희망 때문에 바로 정지되지(나를 선택한 분 무응답) 않게 함께 닫는다. 이 회원의 소개 수도 그만큼 돌아온다.
  const fromMe = await db.matchIntroduction.updateMany({
    where: { memberId, returnedAt: null, orders: { none: {} }, OR: [{ response: INTRO_RESPONSE.NONE }, { response: INTRO_RESPONSE.OK, targetId: { notIn: theirOks } }] },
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

/** 승인 완료 회원들을 정지하고 사유를 남긴 뒤, 그 회원과 끝나지 않은 다른 회원의 소개를 정리한다(closeIntroductionsWith). 실제로 정지한 회원을 돌려준다(정지 알림용). 정지는 모두 이 함수로 한다. */
export async function suspendMembers(memberIds: number[], reason: string): Promise<number[]> {
  const suspended: number[] = [];

  for (const id of [...new Set(memberIds)]) {
    await prisma.$transaction(async (tx) => {
      const now       = new Date();
      const { count } = await tx.memberAccount.updateMany({ where: { id, status: MEMBER_STATUS.ACTIVE }, data: { status: MEMBER_STATUS.SUSPENDED, suspendReason: reason, suspendedAt: now } });
      if (count > 0) {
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
export async function suspendUnpaidMatchMembers(): Promise<{ suspended: number[]; applied: AppliedTicket[] }> {
  // 먼저 기한이 지나 돌려받은 매칭권을 다른 미구매 매칭에 쓴다(돌려받은 매칭권이 있는 분이 미구매로 정지되지 않게).
  const applied = await reapplyReturnedTickets(null);
  const cutoff  = Date.now() - MATCH_TICKET_DEADLINE_DAYS * 86_400_000;
  const ids    = [...(await findUnpaidMutualSince(null)).entries()].filter(([, since]) => since.getTime() <= cutoff).map(([id]) => id);

  return { suspended: ids.length === 0 ? [] : await suspendMembers(ids, SUSPEND_REASON_MATCH_UNPAID), applied };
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
 * 기한은 내가 답한 시각(responded_at) + NO_REPLY_DAYS 일이다. 저장하지 않고 계산한다(규칙 src/features/introduction/domain/introduction-rules.ts).
 */
async function findNoReplyRows(targetIds: number[] | null = null): Promise<{ id: bigint; member_id: bigint; target_id: bigint; responded_at: Date }[]> {
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = targetIds === null ? Prisma.empty : Prisma.sql`AND a.target_id = ANY(${targetIds}::bigint[])`; // 이 회원들이 답해야 하는 것만

  return prisma.$queryRaw`
    SELECT a.id, a.member_id, a.target_id, a.responded_at
      FROM ${schema}.match_introductions a
      JOIN ${schema}.member_accounts m ON m.id = a.member_id AND m.status = ${MEMBER_STATUS.ACTIVE}
      JOIN ${schema}.member_accounts t ON t.id = a.target_id AND t.status = ${MEMBER_STATUS.ACTIVE}
     WHERE a.response = ${INTRO_RESPONSE.OK}
       AND a.returned_at IS NULL
       AND a.responded_at IS NOT NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.match_introductions b
          WHERE b.member_id = a.target_id AND b.target_id = a.member_id AND b.response <> ${INTRO_RESPONSE.NONE}
       )
       AND NOT EXISTS (SELECT 1 FROM ${schema}.payment_orders o WHERE o.introduction_id = a.id)
  `;
}

/**
 * 받은 소개 무응답: 운영진이 소개했는데(source=admin) 받은 회원이 아직 답하지 않은 행. 받은 회원이 승인 완료이고, 상대가 탈퇴하지 않았을 때만.
 * 상대가 나를 먼저 매칭 희망했다면 그 소개는 "나를 선택한 분"에서 답하므로 여기서 빼고 그쪽 규칙(상대가 매칭 희망한 시각 기준)을 따른다.
 * 기한은 소개받은 시각(created_at) + NO_REPLY_DAYS 일이다.
 */
async function findReceivedNoReplyRows(memberIds: number[] | null = null): Promise<{ member_id: bigint; created_at: Date }[]> {
  const schema = Prisma.raw(`"${getSchema()}"`);
  const only   = memberIds === null ? Prisma.empty : Prisma.sql`AND a.member_id = ANY(${memberIds}::bigint[])`;

  return prisma.$queryRaw`
    SELECT a.member_id, a.created_at
      FROM ${schema}.match_introductions a
      JOIN ${schema}.member_accounts m ON m.id = a.member_id AND m.status = ${MEMBER_STATUS.ACTIVE}
      JOIN ${schema}.member_accounts t ON t.id = a.target_id AND t.status NOT IN (${MEMBER_STATUS.WITHDRAWN}, ${MEMBER_STATUS.SUSPENDED})
     WHERE a.response = ${INTRO_RESPONSE.NONE}
       AND a.source = ${INTRO_SOURCE.ADMIN}
       AND a.returned_at IS NULL
       ${only}
       AND NOT EXISTS (
         SELECT 1 FROM ${schema}.match_introductions b
          WHERE b.member_id = a.target_id AND b.target_id = a.member_id AND b.response = ${INTRO_RESPONSE.OK}
       )
  `;
}

/**
 * 예약 작업: 기한이 지난 무응답 소개를 정리한다. 보낸 쪽의 소개 행을 반환 표시해(returned_at) 소개 수를 돌려주고(운영진 소개였을 때 1 늘어난다, 주문 내역에 기록),
 * 받은 쪽을 정지하고 사유를 남긴다. 받은 쪽이 매칭권 미구매로 묶여 답할 수 없으면 정지하지 않는다. 소개 수를 돌려받은 회원 목록을 돌려준다(알림용).
 */
export async function expireNoReplyIntroductions(): Promise<{ restored: number[]; suspended: number[] }> {
  const cutoff   = Date.now() - NO_REPLY_DAYS * 86_400_000;
  const rows     = (await findNoReplyRows()).filter((r) => r.responded_at.getTime() <= cutoff);
  const received = (await findReceivedNoReplyRows()).filter((r) => r.created_at.getTime() <= cutoff).map((r) => Number(r.member_id)); // 받은 소개에 답하지 않은 회원(소개 수는 돌려주지 않는다)
  if (rows.length === 0 && received.length === 0) {
    return { restored: [], suspended: [] };
  }

  const held     = await findMatchTicketHolds([...new Set([...rows.map((r) => Number(r.target_id)), ...received])]);
  const now      = new Date();
  const restored = new Set<number>();
  const targets  = new Set<number>();

  for (const row of rows) {
    const { count } = await prisma.matchIntroduction.updateMany({ where: { id: row.id, response: INTRO_RESPONSE.OK, returnedAt: null, orders: { none: {} } }, data: { returnedAt: now, returnedReason: INTRO_RETURN.NO_REPLY } });
    if (count > 0) {
      restored.add(Number(row.member_id));
      if (!held.has(Number(row.target_id))) {
        targets.add(Number(row.target_id));
      }
    }
  }

  for (const id of received) {
    if (!held.has(id)) {
      targets.add(id);
    }
  }

  return { restored: [...restored], suspended: await suspendMembers([...targets], SUSPEND_REASON_NO_REPLY) };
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

/**
 * 이 회원이 지금 정지될 수 있는 가장 이른 시각과 원인(무엇을 하지 않으면 정지되는지). 없으면 null. 예약 작업과 같은 규칙이다(docs/product/suspend-withdraw.md 1절).
 * 매칭권 미구매로 묶였으면 매칭권 기한만 본다(묶인 동안은 무응답으로 정지하지 않는다). 아니면 받은 소개·나를 선택한 분의 무응답 기한 중 가장 이른 것.
 */
export const getSuspensionDeadline = cache(async (memberId: number): Promise<{ at: Date; cause: SuspensionCause } | null> => {
  return (await getSuspensionDeadlines([memberId])).get(memberId) ?? null;
}); // 한 요청 안에서 하단 탭·매칭 탭·내 정보가 같은 회원을 물어도 한 번만 읽는다

/** getSuspensionDeadline 을 여러 회원에 대해 한 번에(회원 목록 한 쪽). 정지 예정이 없는 회원은 Map 에 없다. */
export async function getSuspensionDeadlines(memberIds: number[]): Promise<Map<number, { at: Date; cause: SuspensionCause }>> {
  const result = new Map<number, { at: Date; cause: SuspensionCause }>();
  if (memberIds.length === 0) {
    return result;
  }

  const [held, unpaid, chosen, received] = await Promise.all([
    findMatchTicketHolds(memberIds),
    findUnpaidMutualSince(memberIds),
    findNoReplyRows(memberIds),
    findReceivedNoReplyRows(memberIds),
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

/** 지금 정지 예정인 회원 전체(매칭권 미구매로 묶였거나, 받은 소개·나를 선택한 분에 답할 기한이 진행 중). 회원 목록의 "정지 예정" 필터가 쓴다. 규칙은 getSuspensionDeadline 과 같다. */
export async function findAtRiskMemberIds(): Promise<Set<number>> {
  const [held, chosen, received] = await Promise.all([findMatchTicketHolds(null), findNoReplyRows(), findReceivedNoReplyRows()]);

  return new Set([...held.keys(), ...chosen.map((r) => Number(r.target_id)), ...received.map((r) => Number(r.member_id))]);
}

/** 한 회원의 매칭권 묶임. 묶이지 않았으면 null. */
export async function getMatchTicketHold(memberId: number): Promise<MatchTicketHold | null> {
  return (await findMatchTicketHolds([memberId])).get(memberId) ?? null;
}

/** 내가 선택한(OK 한) 분. mutual 이 true 이면 상대도 나를 OK 한 것(서로 OK)이다. 상대가 패스했거나 아직 답하지 않은 것은 구분해 알려 주지 않는다. */
export interface MyChoice {
  id:        number;
  withdrawn: boolean;
  name:      string;
  birthYear: number;
  region:    string;
  job:       string;
  photoId:   number | null; // 첫 사진(얼굴 사진)
  mutual:    boolean;
  passed:    boolean;       // 상대가 패스함(내 매칭 희망에 패스로 답함)
  chosenAt:  Date | null;   // 내가 OK 한 시각
  profile:   IntroProfile | null; // 받은 소개와 같은 프로필. 탈퇴했으면 null
}

/** 내가 선택한 분: 내가 OK 한 소개. 최근에 고른 순. 서로 OK·패스는 상대가 나에게 보낸 행(상대→나)의 response 로 판정한다(저장하지 않는다). */
export async function listMyChoices(memberId: number): Promise<MyChoice[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId, returnedAt: null, response: INTRO_RESPONSE.OK, respondedAt: { gte: mineVisibleSince() } },
    include: { target: { include: PROFILE_INCLUDE } },
    orderBy: { id: "desc" },
  });
  const back = rows.length === 0 ? [] : await prisma.matchIntroduction.findMany({
    where:  { memberId: { in: rows.map((r) => r.targetId) }, targetId: memberId, returnedAt: null, response: { in: [INTRO_RESPONSE.OK, INTRO_RESPONSE.PASS] } },
    select: { memberId: true, response: true },
  });
  const answer = new Map(back.map((b) => [Number(b.memberId), b.response]));

  return rows.map((row) => ({
    id:        Number(row.id),
    withdrawn: row.target.profile === null,
    name:      row.target.profile?.name ?? WITHDRAWN_NAME,
    birthYear: row.target.profile?.birthYear ?? 0,
    region:    row.target.profile?.region ?? "",
    job:       row.target.profile?.job ?? "",
    photoId:   row.target.photos[0] ? Number(row.target.photos[0].id) : null,
    mutual:    answer.get(Number(row.targetId)) === INTRO_RESPONSE.OK,
    passed:    answer.get(Number(row.targetId)) === INTRO_RESPONSE.PASS,
    chosenAt:  row.respondedAt,
    profile:   toIntroProfile(row.target),
  }));
}

/** 매칭 탭을 열었을 때 새 소개·나를 선택한 분을 "확인함"으로 바꾼다. 홈의 N 표시가 이 값으로 정해진다. */
export async function markMatchesSeen(memberId: number): Promise<void> {
  const now = new Date();

  await prisma.$transaction([
    prisma.matchIntroduction.updateMany({ where: { memberId, seenAt: null }, data: { seenAt: now } }),
    prisma.matchIntroduction.updateMany({ where: { targetId: memberId, response: INTRO_RESPONSE.OK, chosenSeenAt: null }, data: { chosenSeenAt: now } }),
  ]);
}

export interface MatchCounts {
  mutual:   { count: number; hasNew: boolean }; // 서로 매칭 희망
  received: { count: number; hasNew: boolean }; // 받은 소개(아직 답하지 않음, 나를 먼저 매칭 희망한 분 제외)
  chosenMe: { count: number; hasNew: boolean }; // 나를 선택한 분(서로 매칭 희망·내가 패스한 분 제외)
  mine:     { count: number; hasNew: boolean }; // 내가 선택한 분(서로 매칭 희망 제외, 상대의 답을 기다림). 확인 상태를 따로 두지 않아 hasNew 는 항상 false
}

/**
 * 매칭 탭 4개의 개수와 새 항목 여부. 한 사람은 한 탭에만 들어간다. 목록 함수(listNewIntroductions·listChosenMe·listMyChoices)와 같은 규칙이다.
 * 서로 매칭 희망 여부는 저장하지 않고 양쪽 행의 response 로 판정한다. 새 항목은 seenAt·chosenSeenAt 으로 판정한다.
 */
export async function getMatchCounts(memberId: number): Promise<MatchCounts> {
  const [mineRows, chosenRows] = await Promise.all([
    prisma.matchIntroduction.findMany({ where: { memberId, returnedAt: null }, select: { targetId: true, response: true, seenAt: true, respondedAt: true } }),
    prisma.matchIntroduction.findMany({ where: { targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK }, select: { memberId: true, chosenSeenAt: true, member: { select: { status: true } } } }),
  ]);
  const mineSince  = mineVisibleSince(); // 내가 선택한 분: 매칭 희망을 보낸 지 NO_REPLY_DAYS 일 안의 것만(listMyChoices 와 같은 규칙)
  const myResponse = new Map(mineRows.map((r) => [Number(r.targetId), r.response]));
  const choseMe    = new Set(chosenRows.map((r) => Number(r.memberId)));
  const mutualRows = chosenRows.filter((r) => myResponse.get(Number(r.memberId)) === INTRO_RESPONSE.OK);
  const onlyRows   = chosenRows.filter((r) => { const res = myResponse.get(Number(r.memberId)); return (res === undefined || res === INTRO_RESPONSE.NONE) && r.member.status !== MEMBER_STATUS.SUSPENDED; }); // listChosenMe 와 같이 정지된 분은 뺀다
  const received   = mineRows.filter((r) => r.response === INTRO_RESPONSE.NONE && !choseMe.has(Number(r.targetId)));
  const waiting    = mineRows.filter((r) => r.response === INTRO_RESPONSE.OK && !choseMe.has(Number(r.targetId)) && r.respondedAt !== null && r.respondedAt >= mineSince);

  return {
    mutual:   { count: mutualRows.length, hasNew: mutualRows.some((r) => r.chosenSeenAt === null) },
    received: { count: received.length,   hasNew: received.some((r) => r.seenAt === null) },
    chosenMe: { count: onlyRows.length,   hasNew: onlyRows.some((r) => r.chosenSeenAt === null) },
    mine:     { count: waiting.length,    hasNew: false },
  };
}

/** 하단 매칭 탭의 새 알림 표시용: 아직 확인하지 않은 새 소개 + 나를 선택한 분 수(서로 OK 도 나를 선택한 분이라 여기에 들어 있다). 판정은 홈·매칭 탭의 N 표시와 같은 seenAt·chosenSeenAt 이다. */
export async function countNewMatches(memberId: number): Promise<number> {
  const [introductions, chosen] = await Promise.all([
    prisma.matchIntroduction.count({ where: { memberId, returnedAt: null, response: INTRO_RESPONSE.NONE, seenAt: null } }),
    prisma.matchIntroduction.count({ where: { targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK, chosenSeenAt: null, member: { status: { not: MEMBER_STATUS.SUSPENDED } } } }),
  ]);

  return introductions + chosen;
}

/**
 * 새로 도착한 소개에 OK 또는 패스로 답한다. 아직 답하지 않은 내 소개일 때만 바뀐다. 탈퇴한 회원에게는 OK 를 보낼 수 없다(패스로 정리만 한다).
 * OK(매칭 희망)면 받은 상대에게 점수를 더한다(addChosenScore, 같은 트랜잭션).
 * 바뀌었으면 소개받은 상대(targetId)를, 바뀌지 않았으면 null 을 돌려준다.
 */
export async function respondToIntroduction(id: number, memberId: number, response: IntroResponse): Promise<number | null> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.matchIntroduction.updateMany({
      where: {
        id,
        memberId,
        returnedAt: null,
        response: INTRO_RESPONSE.NONE,
        ...(response === INTRO_RESPONSE.OK ? { target: { status: { not: MEMBER_STATUS.WITHDRAWN } } } : {}),
      },
      data:  { response, respondedAt: new Date() },
    });

    if (count === 0) {
      return null;
    }

    const row = await tx.matchIntroduction.findUnique({ where: { id }, select: { targetId: true } });
    if (row === null) {
      return null;
    }

    if (response === INTRO_RESPONSE.OK) {
      await addChosenScore(tx, id, row.targetId);
    }

    return Number(row.targetId);
  });
}

export type ChosenRespondResult = { ok: true; partnerId: number } | { ok: false; reason: "not_found" | "answered" | "withdrawn" };

/**
 * 나를 선택한 분에게 매칭 희망 또는 패스로 답한다. chosenId 는 상대가 나를 매칭 희망한 행이다.
 * 운영진이 그분을 나에게도 소개했다면(아직 답하지 않은 행) 그 행에 답하고, 없으면 source=reply 행을 새로 만든다(소개 수를 쓰지 않는다).
 * 답은 한 번만 할 수 있다. 답하면 그 행을 확인한 것으로 표시한다.
 */
export async function respondToChosen(chosenId: number, memberId: number, response: IntroResponse): Promise<ChosenRespondResult> {
  const chosen = await prisma.matchIntroduction.findFirst({
    where:  { id: chosenId, targetId: memberId, returnedAt: null, response: INTRO_RESPONSE.OK },
    select: { memberId: true, member: { select: { status: true } } },
  });
  if (chosen === null) {
    return { ok: false, reason: "not_found" };
  }
  if (response === INTRO_RESPONSE.OK && chosen.member.status === MEMBER_STATUS.WITHDRAWN) {
    return { ok: false, reason: "withdrawn" };
  }

  const partnerId = chosen.memberId;
  const now       = new Date();

  try {
    const done = await prisma.$transaction(async (tx) => {
      const existing = await tx.matchIntroduction.findUnique({ where: { memberId_targetId: { memberId: BigInt(memberId), targetId: partnerId } }, select: { id: true, response: true } });
      if (existing !== null && existing.response !== INTRO_RESPONSE.NONE) {
        return false;
      }

      const mine = existing === null
        ? await tx.matchIntroduction.create({ data: { memberId, targetId: partnerId, response, respondedAt: now, seenAt: now, source: INTRO_SOURCE.REPLY }, select: { id: true } })
        : await tx.matchIntroduction.update({ where: { id: existing.id }, data: { response, respondedAt: now, seenAt: now }, select: { id: true } });
      if (response === INTRO_RESPONSE.OK) {
        await addChosenScore(tx, mine.id, partnerId); // 나를 선택한 분도 내 매칭 희망을 받은 것이라 점수가 쌓인다
      }
      await tx.matchIntroduction.update({ where: { id: chosenId }, data: { chosenSeenAt: now } });

      return true;
    });

    return done ? { ok: true, partnerId: Number(partnerId) } : { ok: false, reason: "answered" };
  } catch (error) {
    // 같은 순간에 두 번 눌러 행이 이미 생긴 경우
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "answered" };
    }
    throw error;
  }
}

/** 내 프로필 미리보기: 소개받은 분에게 보이는 그대로(공개 설정을 반영한 같은 변환 toIntroProfile). 프로필이 없으면 null. */
export async function getMyProfilePreview(memberId: number): Promise<IntroProfile | null> {
  const account = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: PROFILE_INCLUDE });

  return account === null ? null : toIntroProfile(account);
}

/** 상대(partnerId)도 나를 매칭 희망했는가(서로 매칭 희망). 받은 소개에 답한 순간 상대가 먼저 나를 선택해 둔 경우를 가려 알림을 고른다. */
export async function isMutualWith(memberId: number, partnerId: number): Promise<boolean> {
  return (await prisma.matchIntroduction.count({ where: { memberId: partnerId, targetId: memberId, response: INTRO_RESPONSE.OK, returnedAt: null } })) > 0;
}

/** 회원이 소개 대상(owner)의 사진을 볼 수 있는가: 내가 소개받은 상대이거나, 나를 선택한(OK 한) 분인 경우. */
export async function canViewMemberPhotos(viewerId: number, ownerId: number): Promise<boolean> {
  const intro = await prisma.matchIntroduction.findFirst({
    where: {
      OR: [
        { memberId: viewerId, targetId: ownerId },
        {
          memberId: ownerId,
          targetId: viewerId,
          response: INTRO_RESPONSE.OK,
        },
      ],
    },
    select: { id: true },
  });

  return intro !== null;
}

// ───────────── 관리자 ─────────────

export interface AdminIntroduction {
  id:        number;
  targetId:  number;
  name:      string;
  birthYear: number;
  region:    string;
  response:  IntroResponse;
  returned:  IntroReturn | null; // 소개 수를 돌려준 사유. NULL = 반환 안 됨
  createdAt: Date;
}

export interface IntroCandidate {
  id:             number;
  name:           string;
  birthYear:      number;
  height:         number;
  region:         string;
  job:            string;
  regionDetail:   string;
  mbti:           string;
  isSmoker:       boolean;
  drink:          string;
  religion:       string;
  education:      number;   // 학력 level (표시 이름은 EDUCATION_OPTIONS)
  hobbies:        string[];
  personality:    string;   // 소개 문항(PROFILE_TEXT_FIELDS)
  charm:          string;
  idealType:      string;
  photos:         { id: number; kind: PhotoKind }[]; // 얼굴 사진 → 스타일 사진 순서
  score:          number;   // 회원 점수 합계(member_accounts.match_score. 운영진에게만 보인다)
  okCount:        number;   // 받은 OK 수: 이 사람이 소개받아 OK 를 받은 횟수(match_introductions 에서 센다. 따로 저장하지 않는다)
  unmet:          string[]; // 받는 회원이 고른 중요 조건 중 이 사람이 충족하지 못한 항목 이름. 비어 있으면 모두 충족
  reverseUnmet:   string[]; // 이 사람이 고른 중요 조건 중 받는 회원이 충족하지 못한 항목 이름. 비어 있으면 서로 조건이 맞음
  recentlyActive: boolean;  // 최근 RECENT_ACTIVE_DAYS 안에 활동함
}

/** 다른 후보 한 쪽의 크기. */
export const INTRO_PAGE_SIZE = 15;

export interface IntroCandidateList {
  seekerPicks: ActivePrefItem[]; // 받는 회원이 고른 중요 조건과 그 값(소개 화면에 보여 준다)
  recommended: IntroCandidate[]; // 시스템 추천: 중요 조건을 모두 충족한 후보를 인기순으로 recommendCount(최대 MAX_INTRODUCE)명
  candidates:  IntroCandidate[]; // 다른 후보: 요청한 쪽(page)의 INTRO_PAGE_SIZE명. 추천된 분도 순위대로 포함한다
  total:       number;           // 다른 후보 전체 수(onlyMatched 필터 적용 후)
  page:        number;           // 1부터. 범위를 벗어난 요청은 가까운 쪽으로 맞춘다
  pageSize:    number;
}

/** 회원에게 소개한 목록(최근순). */
export async function listIntroductionsForAdmin(memberId: number): Promise<AdminIntroduction[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId },
    include: { target: { select: { profile: { select: { name: true, birthYear: true, region: true } } } } },
    orderBy: { id: "desc" },
  });

  return rows.map((r) => ({
    id:        Number(r.id),
    targetId:  Number(r.targetId),
    name:      r.target.profile?.name ?? WITHDRAWN_NAME, // 프로필이 없는 것은 탈퇴한 회원뿐이다
    birthYear: r.target.profile?.birthYear ?? 0,
    region:    r.target.profile?.region ?? "",
    response:  r.response as IntroResponse,
    returned:  r.returnedAt === null ? null : (r.returnedReason as IntroReturn),
    createdAt: r.createdAt,
  }));
}

/**
 * 소개할 수 있는 후보: 승인된 이성 회원 중 서로 소개 기록이 없는 분. 이용권은 보지 않는다(소개받는 쪽은 이용권 없이도 답하고 매칭권을 살 수 있다).
 * 한 번 소개한 분, 그리고 반대로 이 회원을 이미 소개받은 분(이미 답했거나 "나를 선택한 분"으로 보이는 분)은 다시 나오지 않는다.
 * 정렬: 매칭 가능성이 높은 순(makeCandidateComparer, introduction-rules.ts). 회원의 중요 조건 충족(고정) 다음은 관리자 추천 설정(match_settings)의 기준 순서.
 * 추천은 중요 조건을 모두 충족한 분만 대상이고, 회원이 중요 조건을 아직 고르지 않았으면 추천하지 않는다.
 * 운영진은 조건을 못 맞춘 분도 직접 고를 수 있지만 unmet 으로 이유를 보여 준다. q(이름 또는 휴대폰 번호 숫자)로 직접 찾을 수 있고, 검색할 때는 조건 충족 필터를 쓰지 않는다.
 *
 * 순위는 가벼운 조회(조건 판정에 필요한 컬럼만, 사진·긴 글 제외)로 전체를 매기고, 사진·소개글은 추천과 요청한 쪽의 분만 불러온다.
 * 조건 판정 규칙은 src/features/introduction/domain/introduction-rules.ts 한 곳이라 SQL 로 옮겨 적지 않고 서버 메모리에서 계산한다.
 */
export async function listIntroCandidates(
  memberId: number,
  gender: Gender,
  remaining: number,
  { page = 1, onlyMatched = true, q = "" }: { page?: number; onlyMatched?: boolean; q?: string } = {},
): Promise<IntroCandidateList> {
  const seeker = await prisma.memberAccount.findUnique({ where: { id: memberId }, include: { profile: true, prefPicks: true } });
  if (seeker?.profile == null) {
    return { seekerPicks: [], recommended: [], candidates: [], total: 0, page: 1, pageSize: INTRO_PAGE_SIZE };
  }

  const prefs       = seeker.profile;
  const picks       = seeker.prefPicks.map((p) => p.prefKey);
  const seekerPicks = activePrefItems(prefs, new Date().getFullYear()).filter((item) => picks.includes(item.key));

  const [pool, oks] = await Promise.all([prisma.memberAccount.findMany({
    where:  {
      id:           { not: memberId },
      status:       MEMBER_STATUS.ACTIVE,
      profile:      { is: { gender: gender === "M" ? "F" : "M", ...(q !== "" && !/^\d+$/.test(q) ? { name: { contains: q } } : {}) } },
      introducedTo:  { none: { memberId } },           // 이 회원에게 이미 소개한 분
      introductions: { none: { targetId: memberId } }, // 반대로 이 회원을 이미 소개받은 분(중복 노출·이미 패스한 분 제외)
      ...(q !== "" && /^\d+$/.test(q) ? { phone: { contains: q } } : {}), // 운영진 검색: 숫자면 휴대폰 번호, 아니면 이름
    },
    select: {
      id:           true,
      matchScore:   true,
      lastActiveAt: true,
      prefPicks:    { select: { prefKey: true } },
      profile:      { select: {
        birthYear: true, height: true, region: true, isSmoker: true, drinkFrequency: true, religion: true, educationLevel: true, assetLevel: true, incomeLevel: true, hasCar: true, ownsHome: true,
        prefBirthYearMin: true, prefBirthYearMax: true, prefHeightMin: true, prefHeightMax: true, prefRegions: true, prefSmoker: true, prefDrinkMax: true, prefReligions: true,
        prefEducationMin: true, prefEducationMax: true, prefAssetMin: true, prefAssetMax: true, prefIncomeMin: true, prefIncomeMax: true, prefCarRequired: true, prefHomeRequired: true,
      } },
    },
  }), prisma.matchIntroduction.groupBy({ by: ["targetId"], where: { response: INTRO_RESPONSE.OK }, _count: { _all: true } })]);

  // 매칭권 미구매로 묶인 회원은 후보에서 뺀다(src/features/payment/domain/match-ticket.ts).
  const held       = await findMatchTicketHolds(pool.map((r) => Number(r.id)));
  const okByTarget = new Map(oks.map((o) => [Number(o.targetId), o._count._all]));

  const now      = new Date();
  const me       = { picks, prefs, traits: prefs };
  const settings = await getRecommendSettings();
  const ranked = pool
    .flatMap((r) => r.profile === null || held.has(Number(r.id)) ? [] : [rankCandidate(me, {
      id:           Number(r.id),
      picks:        r.prefPicks.map((p) => p.prefKey),
      prefs:        r.profile,
      traits:       r.profile,
      lastActiveAt: r.lastActiveAt,
      score:        r.matchScore,
      okCount:      okByTarget.get(Number(r.id)) ?? 0,
    }, now, settings.recentActiveDays)])
    .sort(makeCandidateComparer(settings.sortKeys));

  const recommendedIds = picks.length === 0 ? [] : ranked.filter((c) => c.unmet.length === 0).slice(0, recommendCount(remaining)).map((c) => c.id);
  const filtered       = onlyMatched && q === "" ? ranked.filter((c) => c.unmet.length === 0) : ranked; // 검색할 때는 조건 충족과 관계없이 찾은 분을 모두 보여 준다
  const pageCount      = Math.max(1, Math.ceil(filtered.length / INTRO_PAGE_SIZE));
  const safePage       = Math.min(Math.max(1, Math.floor(page) || 1), pageCount);
  const pageRows       = filtered.slice((safePage - 1) * INTRO_PAGE_SIZE, safePage * INTRO_PAGE_SIZE);

  const ids  = [...new Set([...recommendedIds, ...pageRows.map((c) => c.id)])];
  const full = await prisma.memberAccount.findMany({
    where:   { id: { in: ids } },
    include: { profile: true, photos: { where: { kind: { in: [PHOTO_KIND.FACE, PHOTO_KIND.STYLE] } }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } },
  });
  const rankOf    = new Map(ranked.map((c) => [c.id, c]));
  const prefLabel = (key: string): string => PREF_ITEMS.find((item) => item.key === key)?.label ?? key;
  const byId   = new Map(full.map((r) => [Number(r.id), r]));

  const toCandidate = (id: number): IntroCandidate[] => {
    const r    = byId.get(id);
    const rank = rankOf.get(id);
    if (r?.profile == null || rank === undefined) {
      return [];
    }

    return [{
      id,
      name:           r.profile.name,
      birthYear:      r.profile.birthYear,
      height:         r.profile.height,
      region:         r.profile.region,
      job:            r.profile.job,
      regionDetail:   r.profile.regionDetail,
      mbti:           r.profile.mbti,
      isSmoker:       r.profile.isSmoker,
      drink:          r.profile.drinkFrequency,
      religion:       r.profile.religion,
      education:      r.profile.educationLevel,
      hobbies:        r.profile.hobbies,
      personality:    r.profile.personality,
      charm:          r.profile.charm,
      idealType:      r.profile.idealType,
      photos:         r.photos.map((ph) => ({ id: Number(ph.id), kind: ph.kind as PhotoKind })),
      score:          rank.score,
      okCount:        rank.okCount,
      unmet:          rank.unmet.map(prefLabel),
      reverseUnmet:   rank.reverseUnmet.map(prefLabel),
      recentlyActive: rank.recentlyActive,
    }];
  };

  return {
    seekerPicks,
    recommended: recommendedIds.flatMap(toCandidate),
    candidates:  pageRows.flatMap((c) => toCandidate(c.id)),
    total:       filtered.length,
    page:        safePage,
    pageSize:    INTRO_PAGE_SIZE,
  };
}

export type CreateIntroResult = "ok" | "no_quota" | "over_ticket" | "invalid" | "duplicate" | "ticket_hold";

/**
 * 운영진이 회원에게 상대 여러 명을 한 번에 소개한다. 이용권의 남은 소개 수가 상대 수 이상이어야 하고,
 * 둘 다 승인된 이성 회원이어야 하며, 같은 상대를 두 번 소개하지 않는다. 하나라도 어긋나면 아무도 소개하지 않는다.
 * 소개 수 확인과 생성을 한 트랜잭션에서 한다.
 */
export async function createIntroductions(memberId: number, targetIds: number[], adminId: number): Promise<CreateIntroResult> {
  const ids = [...new Set(targetIds)];
  if (ids.length === 0) {
    return "invalid";
  }

  return prisma.$transaction(async (tx) => {
    const [member, targets] = await Promise.all([
      tx.memberAccount.findUnique({ where: { id: memberId }, include: { profile: true } }),
      tx.memberAccount.findMany({ where: { id: { in: ids } }, include: { profile: true } }),
    ]);
    const valid = !ids.includes(memberId)
      && member?.status === MEMBER_STATUS.ACTIVE && member.profile !== null
      && targets.length === ids.length
      && targets.every((t) => t.status === MEMBER_STATUS.ACTIVE && t.profile !== null && t.profile.gender !== member.profile!.gender);
    if (!valid) {
      return "invalid" as const;
    }

    if ((await tx.matchIntroduction.count({ where: { memberId, targetId: { in: ids } } })) > 0) {
      return "duplicate" as const;
    }

    // 매칭권 미구매로 묶인 회원은 소개받지도, 소개되지도 않는다(src/features/payment/domain/match-ticket.ts).
    if ((await findMatchTicketHolds([memberId, ...ids])).size > 0) {
      return "ticket_hold" as const;
    }

    if ((await computeQuota(tx, memberId)).remaining < ids.length) {
      return "no_quota" as const;
    }

    // 한 번에 지금 쓰는 이용권의 남은 소개 수까지만 소개한다. 다음 이용권은 지금 이용권을 다 쓴 뒤에 소개한다.
    if (ids.length > (await getActiveTicketRemaining(memberId))) {
      return "over_ticket" as const;
    }

    await tx.matchIntroduction.createMany({ data: ids.map((targetId) => ({ memberId, targetId, adminId })) });

    return "ok" as const;
  });
}

export interface IntroHistoryQuery {
  searchType:  "any" | "member" | "target"; // q 를 어느 쪽에서 찾나(any = 소개받은 회원·소개된 상대 둘 다)
  q:           string;                      // 이름·휴대폰·#회원번호 여러 개(searchTermWhere)
  response:    IntroResponse | null; // 소개받은 회원의 응답
  matchedOnly: boolean;              // 매칭 성사(서로 OK)만
  returned?:   "all" | "no" | IntroReturn; // 반환: no = 반환 안 됨, 사유 = 그 사유로 반환된 것
  source?:     "all" | "admin" | "reply";   // 소개 경로: 운영진 소개 / 나를 선택한 분에게 직접 답함
  sinceDays?:  number | null;               // 최근 N일 안의 소개(0 = 오늘)
  memberId?:   number;               // 이 회원이 소개받은 기록만(회원별 이력)
  targetId?:   number;               // 이 회원이 소개된 기록만(회원별 이력)
  sort:        "newest" | "oldest";
  page:        number;
  size:        number;
}

export interface IntroHistoryRow {
  id:              number;
  createdAt:       Date;
  memberId:        number;
  memberName:      string;
  memberGender:    Gender | null;         // 탈퇴했으면 null
  targetId:        number;
  targetName:      string;
  targetGender:    Gender | null;
  response:        IntroResponse;
  respondedAt:     Date | null;
  reverseResponse: IntroResponse | null; // 상대가 이 회원을 소개받은 적이 있으면 그 응답. NULL = 소개받은 적 없음(상대 쪽 기록이 없음)
  reverseRespondedAt: Date | null;       // 상대가 답한 시각. NULL = 아직 답하지 않음 또는 기록 없음
  matched:         boolean;              // 서로 OK: 이 소개와 반대 방향 소개가 모두 ok
  orderStatus:     OrderStatus | null;   // 이 소개로 만든 매칭권 주문의 상태. NULL = 주문 없음
  adminName:       string | null;        // 소개한 관리자. NULL = 기록 없음(이전 기록·계정 삭제)
  returned:        IntroReturn | null;   // 소개 수를 돌려준 사유. NULL = 반환 안 됨
  source:          "admin" | "reply";    // admin = 운영진 소개, reply = 나를 선택한 분에게 직접 답함
}

/**
 * 소개·매칭 이력(관리자). 소개 1건 = 1행. 매칭 성사는 저장하지 않고 이 소개와 반대 방향 소개(상대가 회원을 소개받은 기록)의 response 가
 * 모두 ok 인가로 판정한다. 매칭 성사만 보기는 SQL 한 번으로 해당 소개 id 를 구한 뒤 Prisma 조회에 건다.
 */
export async function listIntroductionHistory(query: IntroHistoryQuery): Promise<{ items: IntroHistoryRow[]; total: number; page: number; size: number }> {
  const and: Prisma.MatchIntroductionWhereInput[] = [];

  const terms = splitSearchTerms(query.q);
  if (terms.length > 0) {
    const who = terms.map(searchTermWhere);
    and.push({
      OR: [
        ...(query.searchType !== "target" ? who.map((w) => ({ member: w })) : []),
        ...(query.searchType !== "member" ? who.map((w) => ({ target: w })) : []),
      ],
    });
  }

  if (query.returned !== undefined && query.returned !== "all") {
    and.push(query.returned === "no" ? { returnedAt: null } : { returnedReason: query.returned });
  }

  if (query.source !== undefined && query.source !== "all") {
    and.push({ source: query.source });
  }

  if (query.sinceDays !== undefined && query.sinceDays !== null) {
    const since = query.sinceDays === 0 ? new Date(new Date().setHours(0, 0, 0, 0)) : new Date(Date.now() - query.sinceDays * 86_400_000);
    and.push({ createdAt: { gte: since } });
  }

  if (query.response !== null) {
    and.push({ response: query.response });
  }

  if (query.memberId !== undefined) {
    and.push({ memberId: query.memberId });
  }

  if (query.targetId !== undefined) {
    and.push({ targetId: query.targetId });
  }

  if (query.matchedOnly) {
    // Raw SQL 은 어댑터의 schema 옵션(search_path)이 적용되지 않으므로 스키마 이름을 직접 붙인다. (getSchema 는 식별자 형식을 검증한다)
    const table = `"${getSchema()}".match_introductions`;
    const ids   = await prisma.$queryRawUnsafe<{ id: bigint }[]>(
      `SELECT a.id FROM ${table} a JOIN ${table} b ON b.member_id = a.target_id AND b.target_id = a.member_id WHERE a.response = 'ok' AND b.response = 'ok'`,
    );
    and.push({ id: { in: ids.map((r) => r.id) } });
  }

  const where: Prisma.MatchIntroductionWhereInput = { AND: and };
  const total = await prisma.matchIntroduction.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.matchIntroduction.findMany({
    where,
    include: {
      member: { select: { profile: { select: { name: true, gender: true } } } },
      target: { select: { profile: { select: { name: true, gender: true } } } },
      admin:  { select: { name: true } },
      orders: { select: { status: true }, orderBy: { id: "desc" }, take: 1 },
    },
    orderBy: query.sort === "oldest" ? [{ createdAt: "asc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "desc" }],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  // 이 쪽 소개의 반대 방향 소개(상대가 회원을 소개받은 기록)를 한 번에 가져온다.
  const reverse = rows.length === 0 ? [] : await prisma.matchIntroduction.findMany({
    where:  { OR: rows.map((r) => ({ memberId: r.targetId, targetId: r.memberId })) },
    select: { memberId: true, targetId: true, response: true, respondedAt: true },
  });
  const reverseOf = new Map(reverse.map((r) => [`${r.memberId}-${r.targetId}`, r]));

  const items = rows.map((r) => {
    const backRow = reverseOf.get(`${r.targetId}-${r.memberId}`);
    const back    = backRow ? (backRow.response as IntroResponse) : null;

    return {
      id:              Number(r.id),
      createdAt:       r.createdAt,
      memberId:        Number(r.memberId),
      memberName:      r.member.profile?.name ?? WITHDRAWN_NAME,
      memberGender:    (r.member.profile?.gender ?? null) as Gender | null,
      targetId:        Number(r.targetId),
      targetName:      r.target.profile?.name ?? WITHDRAWN_NAME,
      targetGender:    (r.target.profile?.gender ?? null) as Gender | null,
      response:        r.response as IntroResponse,
      respondedAt:     r.respondedAt,
      reverseResponse: back,
      reverseRespondedAt: backRow?.respondedAt ?? null,
      matched:         r.response === INTRO_RESPONSE.OK && back === INTRO_RESPONSE.OK,
      orderStatus:     (r.orders[0]?.status ?? null) as OrderStatus | null,
      adminName:       r.admin?.name ?? null,
      returned:        r.returnedAt === null ? null : (r.returnedReason as IntroReturn),
      source:          r.source as "admin" | "reply",
    };
  });

  return { items, total, page, size: query.size };
}

export interface MemberIntroSummary {
  received:   number; // 이 회원이 소개받은 수
  ok:         number; // 그중 OK 한 수
  pass:       number; // 그중 패스한 수
  waiting:    number; // 그중 아직 답하지 않은 수
  matched:    number; // 매칭 성사(서로 OK) 수
  introduced: number; // 이 회원이 다른 회원에게 소개된 수
  gotOk:      number; // 그중 상대에게 OK 를 받은 수
}

/** 회원별 소개·매칭 이력 요약. 모두 match_introductions 에서 그때그때 센다(저장하지 않는다). */
export async function getMemberIntroSummary(memberId: number): Promise<MemberIntroSummary> {
  const table = `"${getSchema()}".match_introductions`; // Raw SQL 은 search_path 가 적용되지 않으므로 스키마 이름을 붙인다.
  const [mine, theirs, matched] = await Promise.all([
    prisma.matchIntroduction.groupBy({ by: ["response"], where: { memberId }, _count: { _all: true } }),
    prisma.matchIntroduction.groupBy({ by: ["response"], where: { targetId: memberId }, _count: { _all: true } }),
    prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT COUNT(*) AS count FROM ${table} a JOIN ${table} b ON b.member_id = a.target_id AND b.target_id = a.member_id WHERE a.member_id = $1 AND a.response = 'ok' AND b.response = 'ok'`,
      BigInt(memberId),
    ),
  ]);
  const of = (rows: typeof mine, response: IntroResponse): number => rows.find((r) => r.response === response)?._count._all ?? 0;

  return {
    received:   mine.reduce((sum, r) => sum + r._count._all, 0),
    ok:         of(mine, INTRO_RESPONSE.OK),
    pass:       of(mine, INTRO_RESPONSE.PASS),
    waiting:    of(mine, INTRO_RESPONSE.NONE),
    matched:    Number(matched[0]?.count ?? 0),
    introduced: theirs.reduce((sum, r) => sum + r._count._all, 0),
    gotOk:      of(theirs, INTRO_RESPONSE.OK),
  };
}
