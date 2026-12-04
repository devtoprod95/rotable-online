import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { markMatchesSeen } from "@/features/introduction/server/repository";
import { isImpersonating } from "@/features/auth/server/session";

/** 매칭 탭을 열었을 때 호출한다. 새 소개와 나를 선택한 분을 확인한 것으로 표시해 홈의 N 표시를 지운다. */
export async function POST() {
  const member = await guardMember([MEMBER_STATUS.ACTIVE]);
  if (member instanceof Response) {
    return member;
  }

  // 관리자 대행 로그인은 회원이 확인한 것으로 기록하지 않는다.
  if (!(await isImpersonating())) {
    await markMatchesSeen(member.id);
  }

  return apiSuccess(null);
}
