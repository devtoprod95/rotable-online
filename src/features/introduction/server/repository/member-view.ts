import "server-only";
import { cache } from "react";
import { MEMBER_STATUS, PHOTO_KIND, type Gender, type PhotoKind } from "@/features/member/domain/member-options";
import { getSuspensionPolicy } from "@/features/system/server/repository";
import { getCurrentMember } from "@/features/auth/server/session";
import { compareByUrgency, noReplyDeadline } from "@/features/introduction/domain/introduction-rules";
import { holdOf, isMutualVisible, matchTicketDeadline, PAID_MATCH_STATUSES, type MatchTicketHold } from "@/features/payment/domain/match-ticket";
import { INTRO_RESPONSE, INTRO_SOURCE, TICKET_KIND, TICKET_STATUS, type TicketStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";
import { findReturnedMatchTickets } from "@/features/payment/server/repository";

/** 회원 화면의 소개·나를 선택한 분·서로 매칭 희망 조회와 사진 열람 권한. */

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
  orderStatus:      TicketStatus | null;     // 내 매칭권 주문(취소 제외)의 상태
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

export const PROFILE_INCLUDE = {
  profile: true,
  photos:  { where: { kind: { in: [PHOTO_KIND.FACE, PHOTO_KIND.STYLE] } }, orderBy: [{ kind: "asc" as const }, { sortOrder: "asc" as const }] },
} satisfies Prisma.MemberAccountInclude;

type AccountWithProfile = Prisma.MemberAccountGetPayload<{ include: typeof PROFILE_INCLUDE }>;

export function toIntroProfile(account: AccountWithProfile): IntroProfile | null {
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

  // 순서: 답하지 않으면 정지되는 소개(운영진 소개, 상대가 정지·탈퇴하지 않음)를 기한이 가까운 순으로, 나머지는 최근에 받은 순(compareByUrgency).
  const items = rows.flatMap((row) => {
    const profile = toIntroProfile(row.target);
    const urgent  = row.source === INTRO_SOURCE.ADMIN && row.target.status !== MEMBER_STATUS.WITHDRAWN && row.target.status !== MEMBER_STATUS.SUSPENDED;

    // 프로필이 없는 것은 탈퇴한 회원뿐이다(가입은 프로필과 함께 만들어진다).
    return profile || row.target.status === MEMBER_STATUS.WITHDRAWN ? [{ item: { id: Number(row.id), profile, isNew: row.seenAt === null, createdAt: row.createdAt }, deadline: urgent ? noReplyDeadline(row.createdAt) : null }] : [];
  });

  return items.sort((a, b) => compareByUrgency({ deadline: a.deadline, at: a.item.createdAt }, { deadline: b.deadline, at: b.item.createdAt }) || b.item.id - a.item.id).map((x) => x.item);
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
      tickets: { where: { memberId, kind: TICKET_KIND.MATCH }, orderBy: { id: "desc" }, take: 1 },
    },
    orderBy: { id: "desc" },
  });

  // 내가 상대에게 보낸 행: ok 면 서로 매칭 희망, pass 면 목록에서 뺀다. 상대의 매칭권은 내 행을 가리킨다.
  const mine = await prisma.matchIntroduction.findMany({
    where:  { memberId, returnedAt: null, targetId: { in: rows.map((r) => r.memberId) }, response: { not: INTRO_RESPONSE.NONE } },
    select: { id: true, targetId: true, response: true, respondedAt: true, tickets: { where: { kind: TICKET_KIND.MATCH, status: { in: [...PAID_MATCH_STATUSES] } }, select: { id: true, status: true, confirmedAt: true } } },
  });
  const myRow    = new Map(mine.map((m) => [Number(m.targetId), m]));
  const returned = new Map((await findReturnedMatchTickets([memberId])).map((r) => [r.orderId, r.returnedAt]));

  const items = rows.flatMap((row) => {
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

    const order       = row.tickets[0];
    const orderStatus = order ? (order.status as TicketStatus) : null;
    const mutual      = back?.response === INTRO_RESPONSE.OK;
    const suspended   = row.member.status === MEMBER_STATUS.SUSPENDED;
    const partnerPay  = back?.tickets.find((o) => o.status === TICKET_STATUS.CONFIRMED);
    const bothPaid    = mutual && !withdrawn && !suspended && orderStatus === TICKET_STATUS.CONFIRMED && partnerPay !== undefined;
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
      paid:             orderStatus === TICKET_STATUS.CONFIRMED,
      partnerPaid:      (back?.tickets.length ?? 0) > 0,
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

  // 순서(compareByUrgency): 하지 않으면 정지되는 것을 기한이 가까운 순으로 먼저 둔다. 서로 매칭 희망이면 내가 아직 사지 않은 것(매칭권 기한), 아니면 내가 아직 답하지 않은 것(무응답 기한).
  // 나머지는 최근 순(서로 매칭 희망이 된 시각, 아니면 상대가 나를 선택한 시각). 기한 규칙은 deadlines.ts 의 getSuspensionDeadlines 와 같다.
  const deadlineOf = (c: ChosenMe): Date | null => {
    if (c.mutual) {
      return c.hold !== null && c.mutualAt !== null ? matchTicketDeadline(c.mutualAt) : null;
    }

    return !c.withdrawn && !c.partnerSuspended && c.orderStatus === null && c.chosenAt !== null ? noReplyDeadline(c.chosenAt) : null;
  };

  return items.sort((a, b) => compareByUrgency({ deadline: deadlineOf(a), at: a.mutualAt ?? a.chosenAt }, { deadline: deadlineOf(b), at: b.mutualAt ?? b.chosenAt }) || b.id - a.id);
}

/** 회원 화면은 개별 면제와 서버의 사유별 정지 설정을 함께 반영한다. */
export const getMemberSuspensionPolicy = cache(async () => {
  const member = await getCurrentMember();

  return getSuspensionPolicy(member?.autoSuspendExempt || undefined);
});

/** 목록에 보여 줄 서로 매칭 희망. 연락처가 공개되거나 매칭권을 돌려받은 지 3일이 지난 것과, 상대가 정지·탈퇴했는데 내가 결제하지 않은 것은 뺀다. 홈·매칭 탭·탭 숫자가 같이 쓴다. */
export async function listVisibleMutuals(memberId: number): Promise<ChosenMe[]> {
  const now = new Date();

  // 상대가 정지·탈퇴해 이어질 수 없는 서로 매칭 희망은, 내가 매칭권을 샀던 경우에만 "돌려받았어요" 안내로 남긴다(그 밖에는 끝난 짝이라 숨긴다).
  // 돌려받은 안내도 연락처 공개와 같은 기간(MUTUAL_VISIBLE_DAYS)만 보여 준다.
  const { unpaid } = await getMemberSuspensionPolicy();

  return (await listChosenMe(memberId)).filter((c) =>
    c.mutual && isMutualVisible(c.revealedAt, now) && isMutualVisible(c.ticketReturnedAt, now)
    && (c.paid || (!c.withdrawn && !c.partnerSuspended && (unpaid || (c.mutualAt !== null && matchTicketDeadline(c.mutualAt) > now)))));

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
