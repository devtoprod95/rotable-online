import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { listPlanTickets } from "@/features/payment/server/repository";
import { parseIdParam } from "@/shared/lib/route-id";

/** 회원이 가진 소개권 목록(회원 목록의 [소개권 반환] 창). 평생소개권의 남은 수 Infinity 는 JSON 에 못 담아 -1 로 보낸다. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.PAYMENTS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const tickets = await listPlanTickets(id);

  return apiSuccess(tickets.map((t) => ({ ...t, remaining: Number.isFinite(t.remaining) ? t.remaining : -1 })));
}
