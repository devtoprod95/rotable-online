import { MEMBER_STATUS } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { cancelPayment } from "@/server/services/payment";

/** 아직 입금하지 않은 주문 취소. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("주문을 찾을 수 없어요.", 404);
  }

  const result = await cancelPayment(member.id, id);

  return result.ok ? apiSuccess(null, "주문을 취소했어요.") : apiFail(result.message, result.status);
}
