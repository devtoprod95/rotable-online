import { MEMBER_STATUS } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { savePrefPicks } from "@/server/services/member-prefs";

/** 승인된 회원이 자신의 선호 조건 중 중요한 것을 고른다. body: { keys: string[] } */
export async function POST(request: Request) {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  const body   = await request.json().catch(() => null);
  const result = await savePrefPicks(member.id, body?.keys);

  return result.ok ? apiSuccess(null, "선호 조건을 골랐어요.") : apiFail(result.message, result.status);
}
