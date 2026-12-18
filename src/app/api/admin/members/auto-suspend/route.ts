import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { setAutoSuspendExempt } from "@/features/member/server/repository";
import { PURCHASE_LIMITS } from "@/features/payment/domain/payment";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { readJsonBody } from "@/shared/lib/read-json-body";

export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const body = await readJsonBody(request);
  const ids  = body.memberIds ?? [body.memberId];
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > PURCHASE_LIMITS.MEMBERS_MAX ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1) || typeof body.exempt !== "boolean") {
    return apiFail(`회원 1~${PURCHASE_LIMITS.MEMBERS_MAX}명과 면제 설정을 확인해 주세요.`);
  }

  const memberIds = [...new Set<number>(ids)];
  const changed   = await setAutoSuspendExempt(memberIds, body.exempt);
  const skipped   = memberIds.length - changed;
  const summary   = body.exempt ? `${changed}명에게 자동 정지 면제를 적용했어요.` : `${changed}명의 자동 정지 면제를 해제했어요.`;

  return apiSuccess({ changed, skipped }, summary + (skipped ? ` 이미 같은 설정이거나 변경할 수 없는 ${skipped}명은 건너뛰었어요.` : ""));
}
