import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { apiServerError } from "@/features/system/server/api-error";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { PUSH_KIND } from "@/features/push/domain/push";
import { rejectMember } from "@/features/member/server/repository";
import { pushAfterResponse } from "@/features/push/server/push";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

const REASON_MAX = 500;

/** 승인 거절. body: { reason: string } — 사유는 회원도 홈에서 본다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = await parseIdParam(params);
  const body   = await readJsonBody(request);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (reason === "" || reason.length > REASON_MAX) {
    return apiFail(`거절 사유를 1~${REASON_MAX}자로 입력해 주세요.`);
  }

  try {
    if (!(await rejectMember(id, reason))) {
      return apiFail("심사 대기 중인 회원이 아니에요.", 409);
    }
    pushAfterResponse(id, PUSH_KIND.REJECTED);

    return apiSuccess(null, "거절했어요.");
  } catch (error) {
    // 마이그레이션 010 을 아직 실행하지 않았거나 Prisma 클라이언트가 예전 것이면 여기로 온다.
    return apiServerError(error, { route: "/api/admin/members/[id]/reject", label: "회원 승인 거절 실패", message: "거절을 저장하지 못했어요. DB 마이그레이션(010)과 Prisma 클라이언트(npm install)가 최신인지 확인해 주세요." });
  }
}
