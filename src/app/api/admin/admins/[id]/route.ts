import { apiFail } from "@/shared/lib/api-response";
import { guardAdmin, manageResponse } from "@/features/admin/server/admin-api";
import { removeAdmin, saveAdmin } from "@/features/admin/server/admin-manage";
import { parseIdParam } from "@/shared/lib/route-id";
import { readJsonBody } from "@/shared/lib/read-json-body";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  const id    = await parseIdParam(params);
  if (admin instanceof Response) {
    return admin;
  }

  if (id === null) {
    return apiFail("관리자를 찾을 수 없습니다.", 404);
  }

  return manageResponse(await saveAdmin(id, await readJsonBody(request)), "저장했어요.");
}

export async function DELETE(_request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  const id    = await parseIdParam(params);
  if (admin instanceof Response) {
    return admin;
  }

  if (id === null) {
    return apiFail("관리자를 찾을 수 없습니다.", 404);
  }

  return manageResponse(await removeAdmin(id, admin.adminId), "삭제했어요.");
}
