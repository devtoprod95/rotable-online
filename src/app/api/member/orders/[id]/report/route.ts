import { MEMBER_STATUS } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { reportPayment } from "@/server/services/payment";

/** 입금 완료. 입금 대기 주문을 "입금 확인 중"으로 바꾸고 운영진에게 텔레그램으로 알린다. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) {
    return apiFail("주문을 찾을 수 없어요.", 404);
  }

  try {
    const result = await reportPayment(member.id, id);

    return result.ok ? apiSuccess(null, "입금 완료를 알렸어요. 운영진이 확인하면 알려 드릴게요.") : apiFail(result.message, result.status);
  } catch (error) {
    console.error("입금 완료 처리 실패", error);

    return apiFail("처리하지 못했어요. 잠시 후 다시 시도해 주세요.", 500);
  }
}
