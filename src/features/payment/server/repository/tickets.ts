import "server-only";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { INTRO_SOURCE, type IntroReturn, type TicketKind, type TicketStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/shared/server/prisma";

/** 이용권(payment_tickets) 목록(회원 주문 내역·관리자)과 돌려받은 소개 기록. 이용권 한 장 = 소개권 1장 또는 매칭 하나에 쓴 매칭권 1장. */

export interface TicketRow {
  id:             number;
  memberId:       number;
  memberName:     string;
  memberPhone:    string;
  kind:           TicketKind;
  status:         TicketStatus;
  profileCount:   number;
  planUnlimited:  boolean;       // 평생소개권(소개 횟수 제한 없음, profile_count 0)
  planName:       string | null; // 소개권의 이름
  counterpart:    string | null; // 매칭권을 쓴 매칭의 상대 이름(운영진이 환불을 확인할 때 필요)
  counterpartId:  number | null; // 매칭권을 쓴 매칭의 상대 회원
  introductionId: number | null;
  purchase:       { amount: number; method: string; reason: string } | null; // 이 이용권이 나온 결제(받은 금액·결제수단·명목. 원본은 payment_purchases). NULL = 결제 기록 없이 만든 예전 주문
  createdAt:      Date;
  confirmedAt:    Date | null;
}

export const TICKET_INCLUDE = {
  member:       { select: { phone: true, profile: { select: { name: true } } } },
  plan:         { select: { name: true, unlimited: true } },
  purchase:     { select: { reason: true, amount: true, method: true } },
  introduction: { select: { memberId: true, member: { select: { profile: { select: { name: true } } } } } },
} satisfies Prisma.PaymentTicketInclude;

type OrderWithRelations = Prisma.PaymentTicketGetPayload<{ include: typeof TICKET_INCLUDE }>;

export function toTicketRow(row: OrderWithRelations): TicketRow {
  return {
    id:             Number(row.id),
    memberId:       Number(row.memberId),
    memberName:     row.member.profile?.name ?? WITHDRAWN_NAME, // 프로필이 없는 것은 탈퇴한 회원뿐이다
    memberPhone:    row.member.profile ? row.member.phone : "", // 탈퇴 회원은 번호가 w+id 로 바뀌어 보여 주지 않는다(원래 번호는 탈퇴 회원 메뉴에 분리 보관)
    kind:           row.kind as TicketKind,
    status:         row.status as TicketStatus,
    profileCount:   row.profileCount,
    planUnlimited:  row.plan?.unlimited ?? false,
    planName:       row.plan?.name ?? null,
    counterpart:    row.introduction ? (row.introduction.member.profile?.name ?? WITHDRAWN_NAME) : null,
    counterpartId:  row.introduction ? Number(row.introduction.memberId) : null,
    introductionId: row.introductionId === null ? null : Number(row.introductionId),
    purchase:       row.purchase === null ? null : { amount: row.purchase.amount, method: row.purchase.method, reason: row.purchase.reason },
    createdAt:      row.createdAt,
    confirmedAt:    row.confirmedAt,
  };
}

export async function listTicketsForMember(memberId: number, take = 200): Promise<TicketRow[]> {
  const rows = await prisma.paymentTicket.findMany({ where: { memberId }, include: TICKET_INCLUDE, orderBy: { id: "desc" }, take });

  return rows.map(toTicketRow);
}

/** 여러 회원의 주문을 한 번에 읽어 회원별로 묶는다(최신순). 탈퇴 회원 목록의 주문 상세 모달용. */
export async function listTicketsForMembers(memberIds: number[]): Promise<Map<number, TicketRow[]>> {
  const rows = await prisma.paymentTicket.findMany({ where: { memberId: { in: memberIds } }, include: TICKET_INCLUDE, orderBy: { id: "desc" } });
  const map  = new Map<number, TicketRow[]>();

  for (const order of rows.map(toTicketRow)) {
    map.set(order.memberId, [...(map.get(order.memberId) ?? []), order]);
  }

  return map;
}

/** 주문 검색 기준. 회원 이름·휴대폰 번호(숫자만, 부분 일치)·매칭권 상대 이름·주문 번호(#12 또는 12). 탈퇴 회원은 프로필이 없어 이름으로는 찾을 수 없다. */
export type TicketSearchType = "name" | "phone" | "counterpart" | "order";

export function ticketSearchWhere(type: TicketSearchType, q: string): Prisma.PaymentTicketWhereInput {
  if (q === "") {
    return {};
  }

  if (type === "name") {
    return { member: { profile: { is: { name: { contains: q } } } } };
  }

  if (type === "phone") {
    const digits = q.replace(/\D/g, "");

    return { member: { phone: { contains: digits === "" ? q : digits } } };
  }

  if (type === "counterpart") {
    return { introduction: { member: { profile: { is: { name: { contains: q } } } } } };
  }

  const id = Number(q.replace(/^#/, ""));

  return Number.isInteger(id) && id > 0 ? { id } : { id: -1 }; // 숫자가 아니면 아무것도 찾지 않는다
}

export interface ReturnedIntroRow {
  id:         number;
  reason:     IntroReturn;
  returnedAt: Date;
}

/** 돌려받은 소개(운영진 소개 중 반환된 것, 최근 순). 회원 주문 내역에 "소개 1회 돌려받음"으로 보인다. 원본은 match_introductions.returned_at·returned_reason. */
export async function listReturnedIntroductions(memberId: number, take = 200): Promise<ReturnedIntroRow[]> {
  const rows = await prisma.matchIntroduction.findMany({
    where:   { memberId, source: INTRO_SOURCE.ADMIN, returnedAt: { not: null } },
    orderBy: { returnedAt: "desc" },
    take,
    select:  { id: true, returnedAt: true, returnedReason: true },
  });

  return rows.map((r) => ({ id: Number(r.id), reason: r.returnedReason as IntroReturn, returnedAt: r.returnedAt! }));
}
