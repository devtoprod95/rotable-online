import { MEMBER_STATUS } from "@/domain/member-options";
import { apiSuccess } from "@/lib/api-response";
import { guardMember } from "@/lib/member-api";
import { markMatchesSeen } from "@/server/repositories/introduction";

/** 매칭 탭을 열었을 때 호출한다. 새 소개와 나를 선택한 분을 확인한 것으로 표시해 홈의 N 표시를 지운다. */
export async function POST() {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  await markMatchesSeen(member.id);

  return apiSuccess(null);
}
