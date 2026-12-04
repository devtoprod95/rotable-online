import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { savePrefPicks } from "@/features/member/server/member-prefs";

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
