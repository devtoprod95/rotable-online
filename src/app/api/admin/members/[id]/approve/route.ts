import { PREF_PICK_LIMIT } from "@/domain/member-options";
import { apiFail, apiSuccess } from "@/lib/api-response";
import { approveMember } from "@/server/repositories/member";
import { guardAdmin } from "@/lib/admin-api";
import { ADMIN_PAGE } from "@/domain/admin-pages";

/** 가입 승인 + 선호 조건 기본(무료) 개수 설정. body: { limit: number } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBER_APPROVE);
  if (admin instanceof Response) {
    return admin;
  }

  const id    = Number((await params).id);
  const body  = await request.json().catch(() => null);
  const limit = Number(body?.limit);

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (!Number.isInteger(limit) || limit < PREF_PICK_LIMIT.MIN || limit > PREF_PICK_LIMIT.MAX) {
    return apiFail(`선호 조건 기본 개수는 ${PREF_PICK_LIMIT.MIN}~${PREF_PICK_LIMIT.MAX} 사이로 정해 주세요.`);
  }

  return (await approveMember(id, limit))
    ? apiSuccess(null, "승인했어요.")
    : apiFail("이미 승인됐거나 심사 대기 중인 회원이 아니에요.", 409);
}
