import { guardAdmin, manageResponse } from "@/features/admin/server/admin-api";
import { saveRole } from "@/features/admin/server/admin-manage";
import { readJsonBody } from "@/shared/lib/read-json-body";

export async function POST(request: Request) {
  const admin = await guardAdmin("super");
  if (admin instanceof Response) {
    return admin;
  }

  return manageResponse(await saveRole(null, await readJsonBody(request)), "권한을 만들었어요.");
}
