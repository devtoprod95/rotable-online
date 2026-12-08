import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { createDetailPage, listDetailPages, parseDetailSave } from "@/features/marketing/server/repository";
import { readJsonBody } from "@/shared/lib/read-json-body";

/** 상세페이지 저장 목록. 최고관리자만. */
export async function GET() {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  return apiSuccess(await listDetailPages());
}

/** 새 이름으로 저장. */
export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const input = parseDetailSave(await readJsonBody(request));
  if (typeof input === "string") {
    return apiFail(input);
  }

  return apiSuccess({ id: await createDetailPage(input, admin.adminId) }, "저장했어요.");
}
