import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { getPlatformOptions, parsePlatformPrices, savePlatformPrices } from "@/features/marketing/server/repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 판매 플랫폼(프립) 상품 옵션 가격 저장. 저장 뒤 합친 옵션 목록을 돌려준다. 최고관리자만. */
export async function PUT(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const input = parsePlatformPrices(await readJsonBody(request));
  if (typeof input === "string") {
    return apiFail(input);
  }

  await savePlatformPrices(input, admin.adminId);

  return apiSuccess({ options: await getPlatformOptions(input.platform) }, "가격을 저장했어요.");
}
