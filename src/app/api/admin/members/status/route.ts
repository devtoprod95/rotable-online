import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { BULK_STATUS_FROM, MEMBER_STATUS_LABEL, STATUS_NEEDS_REASON, bulkStatusRule, type MemberStatus } from "@/features/member/domain/member-options";
import { PURCHASE_LIMITS } from "@/features/payment/domain/payment";
import { PUSH_KIND } from "@/features/push/domain/push";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { pushAfterResponse } from "@/features/push/server/push";
import { changeMemberStatus } from "@/features/member/server/repository";
import { applyApproveGrant, parseApproveGrant } from "@/features/payment/server/approve-grant";
import { readJsonBody } from "@/shared/lib/read-json-body";

const REASON_MAX = 500;

/**
 * 회원 상태 일괄 변경(회원 목록). body: { memberIds: number[], status, reason?: string, grant?: {...} }
 * - status: 바꿀 상태(BULK_STATUS_FROM 의 키). 현재 상태가 맞지 않는 회원은 건너뛴다.
 * - active: 심사 대기는 승인되고, grant 가 있으면 바뀐 회원에게 소개권·매칭권을 함께 지급한다.
 * - rejected·suspended: reason(사유, 회원도 본다) 필요.
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const body   = await readJsonBody(request);
  const ids    = Array.isArray(body?.memberIds) ? [...new Set<number>(body.memberIds.map(Number))] : [];
  const target = body?.status as MemberStatus;
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (ids.length === 0 || ids.length > PURCHASE_LIMITS.MEMBERS_MAX || ids.some((id) => !Number.isInteger(id) || id < 1)) {
    return apiFail(`회원을 1~${PURCHASE_LIMITS.MEMBERS_MAX}명 골라 주세요.`);
  }

  if (!Object.hasOwn(BULK_STATUS_FROM, target)) {
    return apiFail("바꿀 상태를 다시 골라 주세요.");
  }

  if (STATUS_NEEDS_REASON.includes(target) && (reason === "" || reason.length > REASON_MAX)) {
    return apiFail(`사유를 1~${REASON_MAX}자로 입력해 주세요.`);
  }

  const grant = target === "active" ? parseApproveGrant(body?.grant) : null;
  if (grant === "invalid") {
    return apiFail("함께 지급할 소개권·매칭권과 명목을 다시 확인해 주세요.");
  }

  const changed: number[] = [];

  for (const id of ids) {
    const result = await changeMemberStatus(id, target, { reason });
    if (result === false) {
      continue;
    }

    changed.push(id);
    if (result === "approved") {
      pushAfterResponse(id, PUSH_KIND.APPROVED);
    } else if (target === "rejected") {
      pushAfterResponse(id, PUSH_KIND.REJECTED);
    } else if (target === "suspended") {
      pushAfterResponse(id, PUSH_KIND.SUSPENDED);
    }
  }

  if (changed.length === 0) {
    return apiFail(`${bulkStatusRule(target)} 선택한 회원의 현재 상태를 다시 확인해 주세요.`, 409);
  }

  if (grant !== null) {
    await applyApproveGrant(changed, grant, admin.adminId);
  }

  const skipped = ids.length - changed.length;

  return apiSuccess({ changed: changed.length, skipped }, `${changed.length}명의 상태를 ‘${MEMBER_STATUS_LABEL[target]}’로 바꿨어요.${grant !== null ? " 선택한 소개권·매칭권을 함께 지급했어요." : ""}${skipped > 0 ? ` ${skipped}명은 제외했어요. ${bulkStatusRule(target)}` : ""}`);
}
