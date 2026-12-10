import { OFFLINE_EVENT_URL_MAX } from "@/features/marketing/domain/detail-page";
import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { revalidateTag } from "next/cache";
import { MARKETING_SETTINGS_TAG, updateOfflineEventUrl } from "@/features/marketing/server/repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 오프라인 홍보 링크 저장(최고관리자, 관리자 운영 > 홍보 > 오프라인 주소 설정). body: { offlineEventUrl: https 주소 또는 빈 문자열(홍보 카드 숨김) } */
export async function PUT(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const body = await readJsonBody(request);
  const url  = typeof body?.offlineEventUrl === "string" ? body.offlineEventUrl.trim() : null;
  if (url === null || url.length > OFFLINE_EVENT_URL_MAX || (url !== "" && !/^https:\/\/\S+$/.test(url))) {
    return apiFail("https:// 로 시작하는 주소를 넣거나 비워 주세요.");
  }

  await updateOfflineEventUrl(url, admin.adminId);
  revalidateTag(MARKETING_SETTINGS_TAG, { expire: 0 }); // 다음 요청부터 새 주소

  return apiSuccess(null, url === "" ? "오프라인 홍보 카드를 숨겼어요." : "오프라인 홍보 링크를 저장했어요.");
}
