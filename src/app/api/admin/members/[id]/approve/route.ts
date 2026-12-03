import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { PUSH_KIND } from "@/domain/push";
import { approveMember } from "@/server/repositories/member";
import { pushAfterResponse } from "@/server/push";
import { grantOpenEventPlan } from "@/server/repositories/payment";
import { guardAdmin } from "@/lib/admin-api";
import { ADMIN_PAGE } from "@/domain/admin-pages";

/** 가입 승인 + 선호 조건 기본 개수 설정. openEvent 가 true 면 첫 이용권도 무료로 지급한다(최초 1회). body: { limit: number, openEvent: boolean } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const id    = Number((await params).id);
  const body  = await request.json().catch(() => null);
  const limit = Number(body?.limit);
  const event = body?.openEvent === true; // 이 회원에게 오픈 기념 이벤트(첫 이용권 무료)를 적용하는가

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (!Number.isInteger(limit) || limit < PREF_PICK_LIMIT.MIN || limit > PREF_PICK_LIMIT.MAX) {
    return apiFail(`선호 조건 기본 개수는 ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX} 사이로 정해 주세요.`);
  }

  if (!(await approveMember(id, limit))) {
    return apiFail("이미 승인됐거나 심사 대기 중인 회원이 아니에요.", 409);
  }

  // 승인 화면에서 오픈 기념 이벤트를 켰으면 첫 이용권을 무료로 지급한다(최초 1회). 지급하면 회원은 결제 없이 바로 선호 조건을 고를 수 있다.
  const granted = event && (await grantOpenEventPlan(id));
  pushAfterResponse(id, PUSH_KIND.APPROVED);

  return apiSuccess({ granted }, granted ? "승인했어요. 오픈 기념 이벤트로 이용권을 지급했어요." : "승인했어요.");
}
