import "server-only";
import type { MemberStatus } from "@/domain/member-options";
import { apiFail } from "@/lib/api-response";
import type { SessionMember } from "@/server/repositories/member";
import { getCurrentMember } from "@/server/services/session";

/** 회원 API 공통 확인. 로그인했고 허용된 상태이면 회원, 아니면 응답(Response)을 돌려준다. */
export async function guardMember(allowed: MemberStatus[]): Promise<SessionMember | Response> {
  const member = await getCurrentMember();
  if (member === null) {
    return apiFail("로그인이 필요합니다.", 401);
  }

  if (!allowed.includes(member.status)) {
    return apiFail("지금은 이 기능을 쓸 수 없는 상태예요.", 409);
  }

  return member;
}
