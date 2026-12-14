import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { PURCHASE_KIND } from "@/features/payment/domain/payment";
import { listPurchasesForMember } from "@/features/payment/server/repository";
import { parseIdParam } from "@/shared/lib/route-id";

/** 회원에게 지급한 매칭권·선호 조건 내역(회원 목록의 [상품 반환] 창). 소개권은 회수 대상이 아니라(환불을 쓴다) 뺀다. 최근 순. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const purchases = (await listPurchasesForMember(id, 100)).filter((p) => p.kind !== PURCHASE_KIND.PLAN);

  return apiSuccess(purchases);
}
