import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PREF_PICK_LIMIT } from "@/features/member/domain/member-options";
import { GRANT_LIMITS } from "@/features/payment/domain/payment";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { updatePrefPickLimits } from "@/features/member/server/repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 회원이 가진 선호 조건 개수를 limit 개로 바꾼다(더하지 않고 그 값으로 바꾼다). 지급 폼의 "선호 조건"(회원 상세 1명·회원 목록 여러 명)이 쓴다.
 * body: { memberIds: number[], limit: number(PREF_PICK_LIMIT.MIN~MAX) }. 결제 관리 권한이 필요하다. 승인 완료·심사 대기가 아닌 회원은 건너뛴다.
 * 이미 고른 조건이 새 개수보다 많은 회원은 고른 조건을 지우고, 회원이 다시 골라 저장해야 소개된다.
 */
export async function POST(request: Request) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const body  = await readJsonBody(request);
  const ids   = Array.isArray(body?.memberIds) ? [...new Set<number>(body.memberIds.map(Number))] : [];
  const limit = Number(body?.limit);

  if (ids.length === 0 || ids.length > GRANT_LIMITS.MEMBERS_MAX || ids.some((id) => !Number.isInteger(id) || id < 1)) {
    return apiFail(`회원을 1~${GRANT_LIMITS.MEMBERS_MAX}명 골라 주세요.`);
  }

  if (!Number.isInteger(limit) || limit < PREF_PICK_LIMIT.MIN || limit > PREF_PICK_LIMIT.MAX) {
    return apiFail(`선호 조건 개수는 ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX}개로 정해 주세요.`);
  }

  const result = await updatePrefPickLimits(ids, limit);
  if (result.changed === 0) {
    return apiFail("승인 완료·심사 대기 회원만 바꿀 수 있어요.", 409);
  }

  const notes = [
    result.reset > 0 ? ` 이미 고른 조건이 더 많던 ${result.reset}명은 고른 조건을 지웠어요(다시 골라 저장해야 소개돼요).` : "",
    result.skipped > 0 ? ` 바꿀 수 없는 상태의 ${result.skipped}명은 건너뛰었어요.` : "",
  ].join("");

  return apiSuccess(result, `${result.changed}명의 선호 조건을 ${limit}개로 바꿨어요.${notes}`);
}
