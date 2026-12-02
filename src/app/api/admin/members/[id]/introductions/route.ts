import { ADMIN_PAGE } from "@/domain/admin-pages";
import { MEMBER_STATUS } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { createIntroduction, listIntroCandidates } from "@/server/repositories/introduction";
import { findMemberForAdmin } from "@/server/repositories/member";
import { getQuota } from "@/server/repositories/payment";
import { canAccess } from "@/server/services/admin-session";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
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

  const [candidates, quota] = await Promise.all([
    listIntroCandidates(member.id, member.gender),
    getQuota(member.id),
  ]);

  return apiSuccess({ candidates, remaining: quota.remaining, year: new Date().getFullYear() });
}

/** 회원에게 상대를 소개한다. body: { targetId }. 이용권의 남은 소개 수가 있어야 한다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }

  const id       = Number((await params).id);
  const body     = await request.json().catch(() => null);
  const targetId = Number(body?.targetId);

  if (!Number.isInteger(id) || id < 1 || !Number.isInteger(targetId) || targetId < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const result = await createIntroduction(id, targetId);
  const fails  = {
    invalid:   ["승인된 이성 회원끼리만 소개할 수 있어요.", 409],
    duplicate: ["이미 소개한 분이에요.", 409],
    no_quota:  ["이용권의 남은 소개 수가 없어요. 회원이 이용권을 결제해야 해요.", 409],
  } as const;

  return result === "ok" ? apiSuccess(null, "소개했어요.") : apiFail(fails[result][0], fails[result][1]);
}
