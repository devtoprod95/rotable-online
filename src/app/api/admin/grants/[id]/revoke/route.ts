import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { revokePurchase } from "@/features/payment/server/repository";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

const REASON_MAX = 500;

/**
 * 지급한 매칭권·선호 조건 추가분을 회수한다(회원 상세 지급 내역의 [회수]). 결제 관리 권한이 필요하다.
 * body: { quantity: number(회수할 장수·개수, 지급 수량 이하), reason: string(사유, 최대 500자) }. 지급 한 건에 한 번만 회수한다.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("지급 내역을 찾을 수 없어요.", 404);
  }

  const body     = await readJsonBody(request);
  const quantity = Number(body.quantity);
  const reason   = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    return apiFail("회수할 수량을 확인해 주세요.");
  }
  if (reason === "" || reason.length > REASON_MAX) {
    return apiFail(`회수 사유를 ${REASON_MAX}자 이하로 적어 주세요.`);
  }

  const result = await revokePurchase(id, quantity, reason, admin.adminId);
  if (result === "ok") {
    return apiSuccess(null, "회수했어요.");
  }
  if (result === "not_found") {
    return apiFail("지급 내역을 찾을 수 없어요.", 404);
  }
  if (result === "not_revocable") {
    return apiFail("소개권 지급은 회수할 수 없어요. 환불을 이용해 주세요.", 409);
  }
  if (result === "already") {
    return apiFail("이미 회수한 지급이에요.", 409);
  }
  if (result === "too_many") {
    return apiFail("지급한 수량보다 많이 회수할 수 없어요.", 409);
  }
  if ("held" in result) {
    return apiFail(`지금 남은 매칭권은 ${result.held}장이라 그보다 많이 회수할 수 없어요. 이미 매칭에 쓴 매칭권은 회수하지 않아요.`, 409);
  }

  return apiFail(`회원이 이미 선호 조건을 ${result.picks}개 골랐어요. 회수한 뒤 개수가 그보다 적어지면 회수할 수 없어요. 회원이 조건을 풀어야 해요.`, 409);
}
