import { apiFail } from "@/shared/lib/api-response";
import { guardAdmin, manageResponse } from "@/features/admin/server/admin-api";
import { removeRole, saveRole } from "@/features/admin/server/admin-manage";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  const id    = Number((await params).id);
  if (admin instanceof Response) {
    return admin;
  }

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("권한을 찾을 수 없습니다.", 404);
  }

  return manageResponse(await saveRole(id, (await request.json().catch(() => null)) ?? {}), "저장했어요.");
}

export async function DELETE(_request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  const id    = Number((await params).id);
  if (admin instanceof Response) {
    return admin;
  }

  if (!Number.isInteger(id) || id < 1) {
    return apiFail("권한을 찾을 수 없습니다.", 404);
  }

  return manageResponse(await removeRole(id), "삭제했어요.");
}
