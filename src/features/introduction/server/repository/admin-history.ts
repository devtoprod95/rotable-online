import "server-only";
import { isAutoPass } from "@/features/introduction/domain/introduction-rules";
import { WITHDRAWN_NAME, type Gender } from "@/features/member/domain/member-options";
import { INTRO_RESPONSE, type IntroResponse, type IntroReturn, type TicketStatus } from "@/features/payment/domain/payment";
import { Prisma } from "@/generated/prisma/client";
import { clampPage } from "@/shared/lib/pagination";
import { getSchema, prisma } from "@/shared/server/prisma";
import { searchTermWhere, splitSearchTerms } from "@/features/member/server/member-search";

/** 관리자 소개 이력과 회원별 소개 요약. */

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
  autoPass:        boolean;
  reverseAutoPass: boolean;
  respondedAt:     Date | null;
  reverseResponse: IntroResponse | null; // 상대가 이 회원을 소개받은 적이 있으면 그 응답. NULL = 소개받은 적 없음(상대 쪽 기록이 없음)
  reverseRespondedAt: Date | null;       // 상대가 답한 시각. NULL = 아직 답하지 않음 또는 기록 없음
  matched:         boolean;              // 서로 OK: 이 소개와 반대 방향 소개가 모두 ok
  orderStatus:     TicketStatus | null;   // 이 소개로 만든 매칭권 주문의 상태. NULL = 주문 없음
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
      tickets: { select: { status: true }, orderBy: { id: "desc" }, take: 1 },
    },
    orderBy: query.sort === "oldest" ? [{ createdAt: "asc" }, { id: "asc" }] : [{ createdAt: "desc" }, { id: "desc" }],
    skip:    (page - 1) * query.size,
    take:    query.size,
  });

  // 이 쪽 소개의 반대 방향 소개(상대가 회원을 소개받은 기록)를 한 번에 가져온다.
  const reverse = rows.length === 0 ? [] : await prisma.matchIntroduction.findMany({
    where:  { OR: rows.map((r) => ({ memberId: r.targetId, targetId: r.memberId })) },
    select: { memberId: true, targetId: true, response: true, respondedAt: true, returnedReason: true },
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
      autoPass:        isAutoPass(r, backRow),
      reverseAutoPass: isAutoPass(backRow, r),
      respondedAt:     r.respondedAt,
      reverseResponse: back,
      reverseRespondedAt: backRow?.respondedAt ?? null,
      matched:         r.response === INTRO_RESPONSE.OK && back === INTRO_RESPONSE.OK,
      orderStatus:     (r.tickets[0]?.status ?? null) as TicketStatus | null,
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
