import { apiFail, apiSuccess } from "@/shared/lib/api-response";
import { guardAdmin } from "@/features/admin/server/admin-api";
import { deleteDetailPage, findDetailPage, parseDetailSave, updateDetailPage } from "@/features/marketing/server/repository";

type Context = { params: Promise<{ id: string }> };

const NOT_FOUND = "저장본을 찾을 수 없어요.";

async function idOf(params: Context["params"]): Promise<number | null> {
  const id = Number((await params).id);

  return Number.isInteger(id) && id > 0 ? id : null;
}

/** 저장본 하나(내용 포함) 불러오기. */
export async function GET(_request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const id   = await idOf(params);
  const save = id === null ? null : await findDetailPage(id);

  return save === null ? apiFail(NOT_FOUND, 404) : apiSuccess(save);
}

/** 지금 저장본에 덮어 저장. */
export async function PUT(request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const id    = await idOf(params);
  const input = parseDetailSave((await request.json().catch(() => null)) ?? {});
  if (typeof input === "string") {
    return apiFail(input);
  }

  return id !== null && (await updateDetailPage(id, input, admin.adminId)) ? apiSuccess({ id }, "저장했어요.") : apiFail(NOT_FOUND, 404);
}

export async function DELETE(_request: Request, { params }: Context) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  const id = await idOf(params);

  return id !== null && (await deleteDetailPage(id)) ? apiSuccess(null, "삭제했어요.") : apiFail(NOT_FOUND, 404);
}
