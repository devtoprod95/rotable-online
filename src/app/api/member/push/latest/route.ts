import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { findLatestMemberPush } from "@/features/push/server/push-repository";

/** 알림을 볼 수 있는 회원: 알림을 받을 수 있는 상태(심사 대기·승인 완료·승인 거절)와 같다. */
const ALLOWED = [MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE, MEMBER_STATUS.REJECTED];

/** 가장 최근에 받은 알림 한 건(없으면 null). 화면 위에서 내려오는 알림 카드가 쓴다. */
export async function GET() {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
  }

  return apiSuccess(await findLatestMemberPush(member.id));
}
