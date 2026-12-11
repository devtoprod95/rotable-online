import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { PUSH_KIND } from "@/features/push/domain/push";
import { approveMember } from "@/features/member/server/repository";
import { pushAfterResponse } from "@/features/push/server/push";
import { applyApproveGrant, parseApproveGrant } from "@/features/payment/server/approve-grant";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 가입 승인. body: { grant?: { planId?, planAmount?, matchQuantity?, matchAmount?, pickQuantity?, pickAmount?, reason, method } }. 상품마다 받은 금액(회원 1명당)을 따로 받는다.
 * grant 가 있으면 승인한 뒤 소개권·매칭권을 함께 지급한다(명목 reason).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const id   = await parseIdParam(params);
  const body = await readJsonBody(request);

  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const grant = parseApproveGrant(body?.grant);
  if (grant === "invalid") {
    return apiFail("함께 지급할 소개권·매칭권과 명목을 다시 확인해 주세요.");
  }

  if (!(await approveMember(id))) {
    return apiFail("이미 승인됐거나 심사 대기 중인 회원이 아니에요.", 409);
  }

  // 승인과 함께 고른 소개권·매칭권을 지급한다.
  const given = grant !== null && (await applyApproveGrant([id], grant, admin.adminId));
  pushAfterResponse(id, PUSH_KIND.APPROVED);

  return apiSuccess({ given }, `승인했어요.${given ? " 선택한 소개권·매칭권을 지급했어요." : ""}`);
}
