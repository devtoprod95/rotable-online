import { ADMIN_PAGE } from "@/features/admin/domain/admin-pages";
import { PUSH_KIND, PUSH_TEST_TARGETS, pushTestBody } from "@/features/push/domain/push";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { sendPushToMember } from "@/features/push/server/push";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 이 회원이 알림을 켠 모든 기기로 테스트 알림을 보낸다. body: { path } = 누르면 열 화면(PUSH_TEST_TARGETS 중 하나). 결과(기기 수·성공·만료)를 바로 알려 준다. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await guardAdmin(ADMIN_PAGE.MEMBERS);
  if (admin instanceof Response) {
    return admin;
  }

  const id = await parseIdParam(params);
  if (id === null) {
    return apiFail("회원을 찾을 수 없습니다.", 404);
  }

  const path   = (await readJsonBody(request)).path ?? "/home"; // 확인은 아래 PUSH_TEST_TARGETS 와 같은지로 한다
  const target = PUSH_TEST_TARGETS.find((t) => t.path === path);
  if (target === undefined) {
    return apiFail("이동할 화면을 다시 골라 주세요.");
  }

  const result = await sendPushToMember(id, PUSH_KIND.TEST, { url: target.path, body: pushTestBody(target.label) });
  if (!result.configured) {
    return apiFail("서버에 알림 키(VAPID_PUBLIC_KEY · VAPID_PRIVATE_KEY · VAPID_SUBJECT)가 없어요. 환경변수를 넣고 다시 배포해 주세요.", 503);
  }
  if (result.devices === 0) {
    return apiFail("이 회원은 알림을 켠 기기가 없어요. 회원이 홈 화면 추가 · 알림 설정에서 [알림 받기]를 눌러야 해요.", 409);
  }

  const parts = [`기기 ${result.devices}대 중 ${result.sent}대로 보냈어요. 알림을 누르면 [${target.label}] 화면으로 이동해요.`];
  if (result.expired > 0) {
    parts.push(`만료된 기기 ${result.expired}대는 구독을 지웠어요.`);
  }
  if (result.failed > 0) {
    parts.push(`${result.failed}대는 보내지 못했어요(서버 로그 확인).`);
  }

  return result.sent > 0 ? apiSuccess(result, parts.join(" ")) : apiFail(parts.join(" "), 502);
}
