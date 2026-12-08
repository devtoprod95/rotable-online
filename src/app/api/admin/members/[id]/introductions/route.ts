import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { MAX_INTRODUCE } from "@/features/introduction/domain/introduction-rules";
import { PUSH_KIND } from "@/features/push/domain/push";
import { MEMBER_EVENT } from "@/features/system/domain/realtime";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { createIntroductions, getMatchTicketHold, listIntroCandidates } from "@/features/introduction/server/repository";
import { findMemberForAdmin } from "@/features/member/server/repository";
import { getActiveTicketRemaining, getQuota } from "@/features/payment/server/repository";
import { getPrefPickState } from "@/features/member/server/member-prefs";
import { canAccess } from "@/features/admin/server/admin-session";
import { pushAfterResponse } from "@/features/push/server/push";
import { publishToMember } from "@/features/system/server/realtime";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 선호 조건을 (다시) 골라야 하면 그 안내. 이용권이 바뀌어 고를 수 있는 개수가 달라졌을 때도 회원이 새로 고른 뒤에 소개한다. 아니면 null. */
async function pickPendingMessage(memberId: number): Promise<string | null> {
  const pick = await getPrefPickState(memberId);

  return pick !== null && pick.paid && !pick.done
    ? `회원이 선호 조건 ${pick.required}개를 아직 고르지 않았어요. 회원이 선택을 마치면 소개할 수 있어요.`
    : null;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }
  if (!canAccess(admin, ADMIN_PAGE.MEMBERS)) {
    return apiFail("이 기능을 쓸 권한이 없습니다.", 403);
  }

  const id     = await parseIdParam(params);
  const member = id !== null ? await findMemberForAdmin(id) : null;
  if (member === null || member.status !== MEMBER_STATUS.ACTIVE) {
    return apiFail("승인 완료 회원에게만 소개할 수 있어요.", 404);
  }

  if ((await getMatchTicketHold(member.id)) !== null) {
    return apiFail("매칭권 미구매 회원이에요. 매칭권 결제가 확인될 때까지 소개할 수 없어요.", 409);
  }

  const pending = await pickPendingMessage(member.id);
  if (pending !== null) {
    return apiFail(pending, 409);
  }

  const quota  = await getQuota(member.id);
  const ticket = await getActiveTicketRemaining(member.id); // 한 번에 지금 쓰는 이용권의 남은 소개 수까지만 소개한다
  const query  = new URL(request.url).searchParams;
  const list   = await listIntroCandidates(member.id, member.gender, ticket, {
    page:        Number(query.get("page") ?? 1),
    onlyMatched: query.get("matched") !== "0",
    q:           (query.get("q") ?? "").trim().slice(0, 30),
  });

  return apiSuccess({ ...list, remaining: ticket, later: quota.remaining - ticket, year: new Date().getFullYear() });
}

/** 회원에게 상대 여러 명을 소개한다. body: { targetIds }. 이용권의 남은 소개 수가 상대 수 이상이어야 한다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }

  const id        = await parseIdParam(params);
  const body      = await readJsonBody(request);
  const targetIds = Array.isArray(body?.targetIds) ? body.targetIds.map(Number) : [];

  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }
  if (targetIds.length < 1 || targetIds.length > MAX_INTRODUCE || !targetIds.every((t: number) => Number.isInteger(t) && t > 0)) {
    return apiFail(`소개할 분을 1~${MAX_INTRODUCE}명 골라 주세요.`, 400);
  }

  const pending = await pickPendingMessage(id);
  if (pending !== null) {
    return apiFail(pending, 409);
  }

  const result = await createIntroductions(id, targetIds, admin.adminId);
  const fails  = {
    invalid:     ["승인된 이성 회원끼리만 소개할 수 있어요.", 409],
    duplicate:   ["이미 소개한 분이 있어요. 목록을 새로 불러와 주세요.", 409],
    no_quota:    ["이용권의 남은 소개 수가 모자라요. 소개할 인원을 줄이거나 회원이 이용권을 결제해야 해요.", 409],
    over_ticket: ["지금 쓰는 이용권의 남은 소개 수보다 많이 소개할 수 없어요. 다음 이용권은 이 이용권을 다 쓴 뒤에 소개해 주세요.", 409],
    ticket_hold: ["매칭권 미구매 회원이 있어요. 서로 매칭 희망 뒤 매칭권을 사지 않은 회원은 소개받거나 소개될 수 없어요.", 409],
  } as const;

  if (result === "ok") {
    await publishToMember(id, MEMBER_EVENT.INTRODUCTION);
    pushAfterResponse(id, PUSH_KIND.INTRODUCTION);
  }

  return result === "ok" ? apiSuccess(null, `${new Set(targetIds).size}명을 소개했어요.`) : apiFail(fails[result][0], fails[result][1]);
}
