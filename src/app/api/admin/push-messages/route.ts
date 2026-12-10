import { PUSH_KIND, PUSH_TEST_TARGETS } from "@/features/push/domain/push";
import { ADMIN_MESSAGE_BODY_MAX, ADMIN_MESSAGE_MAX_TO, ADMIN_MESSAGE_TITLE_MAX } from "@/features/push/domain/push-inbox";
import { filterPushRecipientIds } from "@/features/push/server/push-repository";
import { sendPushToMember } from "@/features/push/server/push";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 한 번에 동시에 보내는 수. 푸시 서버와 DB 연결을 한꺼번에 쓰지 않게 나눠 보낸다. */
const CHUNK = 10;

/**
 * 운영진 알림 보내기(최고관리자). body: { memberIds: number[], title, body, path }.
 * path 는 누르면 열 화면이고 PUSH_TEST_TARGETS 중 하나여야 한다(그 밖의 주소는 거절).
 * 알림 목록(member_push_notifications)에는 알림을 켜지 않은 회원에게도 남는다. 응답 data = { recipients, devices, sent }.
 */
export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const input    = await readJsonBody(request);
  const title    = typeof input.title === "string" ? input.title.trim() : "";
  const body     = typeof input.body === "string" ? input.body.trim() : "";
  const target   = PUSH_TEST_TARGETS.find((t) => t.path === input.path);
  const rawIds   = Array.isArray(input.memberIds) ? input.memberIds : [];
  const memberIds = [...new Set(rawIds.filter((id): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0))];

  if (memberIds.length === 0 || memberIds.length > ADMIN_MESSAGE_MAX_TO || memberIds.length !== rawIds.length) {
    return apiFail(`받는 회원을 1~${ADMIN_MESSAGE_MAX_TO}명 골라 주세요.`);
  }
  if (title === "" || title.length > ADMIN_MESSAGE_TITLE_MAX) {
    return apiFail(`제목을 1~${ADMIN_MESSAGE_TITLE_MAX}자로 적어 주세요.`);
  }
  if (body.length > ADMIN_MESSAGE_BODY_MAX) {
    return apiFail(`내용은 ${ADMIN_MESSAGE_BODY_MAX}자까지 적을 수 있어요.`);
  }
  if (target === undefined) {
    return apiFail("누르면 이동할 화면을 다시 골라 주세요.");
  }

  const ids = await filterPushRecipientIds(memberIds);
  if (ids.length === 0) {
    return apiFail("알림을 받을 수 있는 회원이 없어요. 탈퇴했거나 없는 회원이에요.", 404);
  }

  let devices = 0;
  let sent    = 0;
  let failed  = 0;

  for (let i = 0; i < ids.length; i += CHUNK) {
    const results = await Promise.all(ids.slice(i, i + CHUNK).map((id) => sendPushToMember(id, PUSH_KIND.ADMIN_MESSAGE, { title, body, url: target.path }, admin.adminId)));
    for (const r of results) {
      devices += r.devices;
      sent    += r.sent;
      failed  += r.failed;
    }
  }

  const skipped = memberIds.length - ids.length;
  const parts   = [`${ids.length}명에게 보냈어요. 알림 목록에는 모두 남고, 알림을 켠 기기 ${devices}대 중 ${sent}대로 푸시를 보냈어요.`];
  if (failed > 0) {
    parts.push(`${failed}대는 보내지 못했어요(서버 로그 확인).`);
  }
  if (skipped > 0) {
    parts.push(`탈퇴했거나 없는 회원 ${skipped}명은 건너뛰었어요.`);
  }

  return apiSuccess({ recipients: ids.length, devices, sent }, parts.join(" "));
}
