import { ADMIN_PAGE } from "@/domain/admin-pages";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { guardAdmin } from "@/lib/admin-api";
import { rejectMember } from "@/server/repositories/member";

const REASON_MAX = 500;

/** 가입 거절. body: { reason: string } — 사유는 회원도 홈에서 본다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = Number((await params).id);
  const body   = await request.json().catch(() => null);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (reason === "" || reason.length > REASON_MAX) {
    return apiFail(`거절 사유를 1~${REASON_MAX}자로 입력해 주세요.`);
  }

  return (await rejectMember(id, reason)) ? apiSuccess(null, "거절했어요.") : apiFail("심사 대기 중인 회원이 아니에요.", 409);
}
