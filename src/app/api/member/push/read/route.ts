import { MEMBER_STATUS } from "@/features/member/domain/member-options";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardMember } from "@/features/auth/server/member-api";
import { isImpersonating } from "@/features/auth/server/session";
import { markAllMemberPushRead, markMemberPushRead, markMemberPushTabRead } from "@/features/push/server/push-repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 푸시 알림 목록을 볼 수 있는 회원: 알림을 받을 수 있는 상태(심사 대기·승인 완료·승인 거절)와 같다. */
const ALLOWED = [MEMBER_STATUS.PENDING, MEMBER_STATUS.ACTIVE, MEMBER_STATUS.REJECTED];

/**
 * 읽음 처리. 본문 { id } = 알림 하나, { tab: "service" | "admin" } = 그 탭의 알림 모두(탭에 들어오면 자동), { all: true } = 모두 읽음. 응답 data = { unread }: 남은 안 읽은 수(앱 뱃지 숫자).
 * 서비스 워커가 알림을 눌렀을 때도 { id } 로 부른다. 관리자 대행 로그인은 회원의 읽음 기록을 바꾸지 못하게 거절한다(403).
 */
export async function POST(request: Request) {
  const member = await guardMember(ALLOWED);
  if (member instanceof Response) {
    return member;
  }

  if (await isImpersonating()) {
    return apiFail("관리자 대행 로그인 중에는 알림을 읽음 처리할 수 없어요.", 403);
  }

  const body = await readJsonBody(request);
  if (body.tab === "service" || body.tab === "admin") {
    return apiSuccess({ unread: await markMemberPushTabRead(member.id, body.tab) });
  }

  if (body.all === true) {
    return apiSuccess({ unread: await markAllMemberPushRead(member.id) });
  }

  if (typeof body.id !== "number" || !Number.isSafeInteger(body.id) || body.id < 1) {
    return apiFail("알림 정보를 확인하지 못했어요.");
  }

  return apiSuccess({ unread: await markMemberPushRead(member.id, body.id) });
}
