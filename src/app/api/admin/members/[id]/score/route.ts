import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { SCORE_ADJUST } from "@/features/introduction/domain/match-score";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { addAdminScore } from "@/features/introduction/server/score-repository";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/**
 * 회원 점수를 운영진이 직접 올리거나 내린다. body: { points: number(0 제외, ±SCORE_ADJUST.MAX), reason: string }
 * 점수 기록을 1건 추가하고, 합계(member_accounts.match_score)는 DB 트리거가 같이 바꾼다.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.INTRODUCE);
  if (admin instanceof Response) {
    return admin;
  }

  const id     = await parseIdParam(params);
  const body   = await readJsonBody(request);
  const points = Number(body?.points);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";

  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  if (!Number.isInteger(points) || points === 0 || Math.abs(points) > SCORE_ADJUST.MAX) {
    return apiFail(`점수는 -${SCORE_ADJUST.MAX}~${SCORE_ADJUST.MAX} 사이(0 제외)로 입력해 주세요.`);
  }

  if (reason === "" || reason.length > SCORE_ADJUST.REASON_MAX) {
    return apiFail(`이유를 1~${SCORE_ADJUST.REASON_MAX}자로 입력해 주세요.`);
  }

  const result = await addAdminScore(id, points, reason, admin.adminId);

  return result === "ok"
    ? apiSuccess(null, `점수를 ${points > 0 ? `${points}점 올렸어요` : `${-points}점 내렸어요`}.`)
    : apiFail("회원을 찾을 수 없습니다.", 404);
}
