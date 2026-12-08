import { guardAdmin, manageResponse } from "@/features/admin/server/admin-api";
import { saveAdmin } from "@/features/admin/server/admin-manage";
import { readJsonBody } from "@/shared/lib/read-json-body";

export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  return manageResponse(await saveAdmin(null, await readJsonBody(request)), "관리자를 만들었어요.");
}
