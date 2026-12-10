import { listPushRecipientsByIds, searchPushRecipients } from "@/features/push/server/push-repository";
import { ADMIN_MESSAGE_MAX_TO } from "@/features/push/domain/push-inbox";
import { apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";

/** 알림 받을 회원 찾기(최고관리자). ?q= 이름·휴대폰 일부·#회원번호(최대 10명), 또는 ?ids=1,2,3 회원 번호로 표시 정보 읽기(최대 ADMIN_MESSAGE_MAX_TO 명). */
export async function GET(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const params = new URL(request.url).searchParams;
  const ids    = (params.get("ids") ?? "").split(",").filter((v) => /^\d{1,15}$/.test(v)).map(Number).slice(0, ADMIN_MESSAGE_MAX_TO);
  if (params.has("ids")) {
    return apiSuccess(ids.length === 0 ? [] : await listPushRecipientsByIds(ids));
  }

  const q = (params.get("q") ?? "").trim().slice(0, 50);

  return apiSuccess(await searchPushRecipients(q));
}
