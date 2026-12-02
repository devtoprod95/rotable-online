import { ADMIN_PAGE } from "@/domain/admin-pages";
import { QUOTA_ADJUST } from "@/domain/payment";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { adjustQuota } from "@/server/repositories/payment";

/**
 * 받을 수 있는 소개 수를 운영진이 직접 조정한다. body: { amount: number(0 제외, ±QUOTA_ADJUST.MAX), reason: string }
 * 예: 탈퇴한 회원을 소개해 드린 만큼 +1. 줄일 때는 남은 소개 수보다 많이 줄일 수 없다.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = Number((await params).id);
  const body   = await request.json().catch(() => null);
  const amount = Number(body?.amount);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > QUOTA_ADJUST.MAX) {
    return apiFail(`조정할 수는 -${QUOTA_ADJUST.MAX}~${QUOTA_ADJUST.MAX} 사이(0 제외)로 입력해 주세요.`);
  }

  if (reason === "" || reason.length > QUOTA_ADJUST.REASON_MAX) {
    return apiFail(`조정 이유를 1~${QUOTA_ADJUST.REASON_MAX}자로 입력해 주세요.`);
  }

  const result = await adjustQuota(id, amount, reason, admin.adminId);

  return result === "ok"
    ? apiSuccess(null, `소개 수를 ${amount > 0 ? `${amount} 늘렸어요` : `${-amount} 줄였어요`}.`)
    : apiFail("남은 소개 수보다 많이 줄일 수 없어요.", 409);
}
