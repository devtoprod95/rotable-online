import { ADMIN_PAGE } from "@/domain/admin-pages";
import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { GRANT_LIMITS } from "@/domain/payment";
import { PUSH_KIND } from "@/domain/push";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { pushAfterResponse } from "@/server/push";
import { approveMember } from "@/server/repositories/member";
import { grantOpenEventPlan } from "@/server/repositories/payment";
import { applyApproveGrant, parseApproveGrant } from "@/server/services/approve-grant";

/**
 * 심사 대기 회원 일괄 승인. 회원 목록에서 고른 회원에게 같은 선호 조건 기본 개수를 정해 승인한다(심사 대기가 아닌 회원은 건너뛴다).
 * body: { memberIds: number[], limit: number, openEvent: boolean, grant?: { planId?, pickCount?, matchQuantity?, reason } }. grant 가 있으면 승인된 회원에게 이용권·매칭권을 함께 지급한다. openEvent 가 true 면 첫 이용권도 무료로 지급한다(최초 1회, 회원 한 명 승인과 같다).
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const body  = await request.json().catch(() => null);
  const ids   = Array.isArray(body?.memberIds) ? [...new Set<number>(body.memberIds.map(Number))] : [];
  const limit = Number(body?.limit);

  if (ids.length === 0 || ids.length > GRANT_LIMITS.MEMBERS_MAX || ids.some((id) => !Number.isInteger(id) || id < 1)) {
    return apiFail(`승인할 회원을 1~${GRANT_LIMITS.MEMBERS_MAX}명 골라 주세요.`);
  }

  if (!Number.isInteger(limit) || limit < PREF_PICK_LIMIT.MIN || limit > PREF_PICK_LIMIT.MAX) {
    return apiFail(`선호 조건 기본 개수는 ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX} 사이로 정해 주세요.`);
  }

  const grant = parseApproveGrant(body?.grant);
  if (grant === "invalid") {
    return apiFail("함께 지급할 이용권·매칭권과 명목을 다시 확인해 주세요.");
  }

  let approved = 0;
  let granted  = 0;
  const done: number[] = [];

  for (const id of ids) {
    if (!(await approveMember(id, limit))) {
      continue;
    }

    approved += 1;
    done.push(id);
    if (grant === null && body?.openEvent === true && (await grantOpenEventPlan(id))) {
      granted += 1;
    }
    pushAfterResponse(id, PUSH_KIND.APPROVED);
  }

  if (grant !== null && done.length > 0) {
    await applyApproveGrant(done, grant, admin.adminId);
    if (body?.openEvent === true) {
      for (const id of done) {
        if (await grantOpenEventPlan(id)) {
          granted += 1;
        }
      }
    }
  }

  if (approved === 0) {
    return apiFail("심사 대기 중인 회원이 없어요.", 409);
  }

  const skipped = ids.length - approved;

  return apiSuccess({ approved, granted, skipped }, `${approved}명을 승인했어요.${grant !== null ? " 선택한 이용권·매칭권을 함께 지급했어요." : ""}${granted > 0 ? ` 오픈 기념 이벤트 이용권을 ${granted}명에게 지급했어요.` : ""}${skipped > 0 ? ` 심사 대기가 아닌 ${skipped}명은 건너뛰었어요.` : ""}`);
}
