import "server-only";
import { WITHDRAWN_NAME } from "@/features/member/domain/member-options";
import { INTRO_SOURCE, type IntroReturn, type OrderKind, type OrderStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { clampPage, type Paged } from "@/shared/lib/pagination";
import { prisma } from "@/shared/server/prisma";

/** 주문 내역(회원·관리자)과 돌려받은 소개 기록. */

export interface OrderRow {
  id:             number;
  memberId:       number;
  memberName:     string;
  memberPhone:    string;
  kind:           OrderKind;
  status:         OrderStatus;
  amount:         number;
  profileCount:   number;
  planUnlimited:  boolean;       // 평생소개권 주문(소개 횟수 제한 없음, profile_count 0)
  planName:       string | null; // 소개권 주문의 소개권 이름
  counterpart:    string | null; // 매칭권 주문의 상대 이름(운영진이 결제·환불을 확인할 때 필요)
  counterpartId:  number | null; // 매칭권 주문의 상대 회원
  introductionId: number | null;
  grant:          { amount: number; method: string; reason: string } | null; // 운영진이 지급한 주문의 지급(금액·결제수단·명목. 매출의 원본은 payment_grants). NULL = 지급 없이 만든 주문
  createdAt:      Date;
  confirmedAt:    Date | null;
}

export const ORDER_INCLUDE = {
  member:       { select: { phone: true, profile: { select: { name: true } } } },
  plan:         { select: { name: true, unlimited: true } },
  grant:        { select: { reason: true, amount: true, method: true } },
  introduction: { select: { memberId: true, member: { select: { profile: { select: { name: true } } } } } },
} satisfies Prisma.PaymentOrderInclude;

type OrderWithRelations = Prisma.PaymentOrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

export function toOrderRow(row: OrderWithRelations): OrderRow {
  return {
    id:             Number(row.id),
    memberId:       Number(row.memberId),
    memberName:     row.member.profile?.name ?? WITHDRAWN_NAME, // 프로필이 없는 것은 탈퇴한 회원뿐이다
    memberPhone:    row.member.profile ? row.member.phone : "", // 탈퇴 회원은 번호가 w+id 로 바뀌어 보여 주지 않는다(원래 번호는 탈퇴 회원 메뉴에 분리 보관)
    kind:           row.kind as OrderKind,
    status:         row.status as OrderStatus,
    amount:         row.amount,
    profileCount:   row.profileCount,
    planUnlimited:  row.plan?.unlimited ?? false,
    planName:       row.plan?.name ?? null,
    counterpart:    row.introduction ? (row.introduction.member.profile?.name ?? WITHDRAWN_NAME) : null,
    counterpartId:  row.introduction ? Number(row.introduction.memberId) : null,
    introductionId: row.introductionId === null ? null : Number(row.introductionId),
    grant:          row.grant === null ? null : { amount: row.grant.amount, method: row.grant.method, reason: row.grant.reason },
    createdAt:      row.createdAt,
    confirmedAt:    row.confirmedAt,
  };
}

export async function listOrdersForMember(memberId: number, take = 200): Promise<OrderRow[]> {
  const rows = await prisma.paymentOrder.findMany({ where: { memberId }, include: ORDER_INCLUDE, orderBy: { id: "desc" }, take });

  return rows.map(toOrderRow);
}

/** 여러 회원의 주문을 한 번에 읽어 회원별로 묶는다(최신순). 탈퇴 회원 목록의 주문 상세 모달용. */
export async function listOrdersForMembers(memberIds: number[]): Promise<Map<number, OrderRow[]>> {
  const rows = await prisma.paymentOrder.findMany({ where: { memberId: { in: memberIds } }, include: ORDER_INCLUDE, orderBy: { id: "desc" } });
  const map  = new Map<number, OrderRow[]>();

  for (const order of rows.map(toOrderRow)) {
    map.set(order.memberId, [...(map.get(order.memberId) ?? []), order]);
  }

  return map;
}

/** 주문 목록 정렬 (기본 newest). amount 는 받은 금액이 큰 순. */
export type OrderSort = "newest" | "oldest" | "amount";

const ORDER_ORDER: Record<OrderSort, Prisma.PaymentOrderOrderByWithRelationInput[]> = {
  newest: [{ id: "desc" }],
  oldest: [{ id: "asc" }],
  amount: [{ grant: { amount: "desc" } }, { amount: "desc" }, { id: "desc" }], // 운영진 지급 주문은 주문 금액이 0이라 받은 금액(지급)으로 먼저 정렬한다
};

/** 주문 검색 기준. 회원 이름·휴대폰 번호(숫자만, 부분 일치)·매칭권 상대 이름·주문 번호(#12 또는 12). 탈퇴 회원은 프로필이 없어 이름으로는 찾을 수 없다. */
export type OrderSearchType = "name" | "phone" | "counterpart" | "order";

export function orderSearchWhere(type: OrderSearchType, q: string): Prisma.PaymentOrderWhereInput {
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

export async function listOrdersForAdmin(query: { status: OrderStatus | null; kind: OrderKind | null; searchType: OrderSearchType; q: string; sort: OrderSort; page: number; size: number }): Promise<Paged<OrderRow>> {
  const where: Prisma.PaymentOrderWhereInput = {
    ...(query.status === null ? {} : { status: query.status }),
    ...(query.kind === null ? {} : { kind: query.kind }),
    ...orderSearchWhere(query.searchType, query.q),
  };
  const total = await prisma.paymentOrder.count({ where });
  const page  = clampPage(query.page, total, query.size);
  const rows  = await prisma.paymentOrder.findMany({
    where,
    include: ORDER_INCLUDE,
    orderBy: ORDER_ORDER[query.sort],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  return { items: rows.map(toOrderRow), total, page, size: query.size };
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
