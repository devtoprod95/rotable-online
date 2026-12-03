import { ADMIN_PAGE } from "@/domain/admin-pages";
import { MEMBER_STATUS } from "@/domain/member-options";
import { MAX_INTRODUCE } from "@/domain/introduction-rules";
import { PUSH_KIND } from "@/domain/push";
import { MEMBER_EVENT } from "@/domain/realtime";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { createIntroductions, getMatchTicketHold, listIntroCandidates } from "@/server/repositories/introduction";
import { findMemberForAdmin } from "@/server/repositories/member";
import { getQuota } from "@/server/repositories/payment";
import { canAccess } from "@/server/services/admin-session";
import { pushAfterResponse } from "@/server/push";
import { publishToMember } from "@/server/realtime";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }
  if (!canAccess(admin, ADMIN_PAGE.MEMBERS)) {
    return apiFail("이 기능을 쓸 권한이 없습니다.", 403);
  }

  const id     = Number((await params).id);
  const member = Number.isSafeInteger(id) && id > 0 ? await findMemberForAdmin(id) : null;
  if (member === null || member.status !== MEMBER_STATUS.ACTIVE) {
    return apiFail("승인 완료 회원에게만 소개할 수 있어요.", 404);
  }

  if ((await getMatchTicketHold(member.id)) !== null) {
    return apiFail("매칭권 미구매 회원이에요. 매칭권 결제가 확인될 때까지 소개할 수 없어요.", 409);
  }

  const quota  = await getQuota(member.id);
  const query  = new URL(request.url).searchParams;
  const list   = await listIntroCandidates(member.id, member.gender, quota.remaining, {
    page:        Number(query.get("page") ?? 1),
    onlyMatched: query.get("matched") !== "0",
  });

  return apiSuccess({ ...list, remaining: quota.remaining, year: new Date().getFullYear() });
}

/** 회원에게 상대 여러 명을 소개한다. body: { targetIds }. 이용권의 남은 소개 수가 상대 수 이상이어야 한다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }

  const id        = Number((await params).id);
  const body      = await request.json().catch(() => null);
  const targetIds = Array.isArray(body?.targetIds) ? body.targetIds.map(Number) : [];

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }
  if (targetIds.length < 1 || targetIds.length > MAX_INTRODUCE || !targetIds.every((t: number) => Number.isInteger(t) && t > 0)) {
    return apiFail(`소개할 분을 1~${MAX_INTRODUCE}명 골라 주세요.`, 400);
  }

  const result = await createIntroductions(id, targetIds, admin.adminId);
  const fails  = {
    invalid:     ["승인된 이성 회원끼리만 소개할 수 있어요.", 409],
    duplicate:   ["이미 소개한 분이 있어요. 목록을 새로 불러와 주세요.", 409],
    no_quota:    ["이용권의 남은 소개 수가 모자라요. 소개할 인원을 줄이거나 회원이 이용권을 결제해야 해요.", 409],
    ticket_hold: ["매칭권 미구매 회원이 있어요. 서로 매칭 희망 뒤 매칭권을 사지 않은 회원은 소개받거나 소개될 수 없어요.", 409],
  } as const;

  if (result === "ok") {
    await publishToMember(id, MEMBER_EVENT.INTRODUCTION);
    pushAfterResponse(id, PUSH_KIND.INTRODUCTION);
  }

  return result === "ok" ? apiSuccess(null, `${new Set(targetIds).size}명을 소개했어요.`) : apiFail(fails[result][0], fails[result][1]);
}
