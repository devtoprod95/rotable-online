import { MEMBER_STATUS } from "@/domain/member-options";
import { INTRO_RESPONSE } from "@/domain/payment";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { respondToIntroduction } from "@/server/repositories/introduction";

/** 새로 도착한 소개에 답하기. body: { response: "ok" | "pass" }. 이미 답한 소개는 바꿀 수 없다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const id       = Number((await params).id);
  const body     = await request.json().catch(() => null);
  const response = body?.response;

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("소개를 찾을 수 없어요.", 404);
  }

  if (response !== INTRO_RESPONSE.OK && response !== INTRO_RESPONSE.PASS) {
    return apiFail("OK 또는 패스로 답해 주세요.");
  }

  return (await respondToIntroduction(id, member.id, response))
    ? apiSuccess(null, response === INTRO_RESPONSE.OK ? "OK 를 보냈어요." : "패스했어요.")
    : apiFail("이미 답했거나 없는 소개예요.", 409);
}
